// 장학금 자격을 규칙 데이터로 계산한다. AI를 쓰지 않고, 입력한 내용은 이 함수 밖으로 나가지 않는다.
// 학교 공지에 분명히 적힌 조건만 미달로 판정하고, 안내가 엇갈리거나 없으면 확인 필요로 둔다.
import type {
  CourseData,
  Finding,
  GuideOnlyCourse,
  Level,
  Missing,
  Model,
  Path,
  Period,
  PeriodState,
  Profile,
  Program,
  ProgramData,
  ProgramResult,
  Season,
  Slot,
  Status,
  StepView,
  TakenCourse,
  Term,
  Track,
  UnclearCourse,
} from './types.ts';

const SEASONS: Season[] = ['spring', 'summer', 'fall', 'winter'];
const STATUS_ORDER: Status[] = ['pass', 'check', 'fail'];

export const LEVEL_NAMES: Record<Level, string> = {
  basic: '초급형',
  intermediate: '중급형',
  advanced: '고급형',
};

export const SLOT_NAMES: Record<Slot, string> = {
  beginner: '초급 교과형',
  intermediate: '중급 교과형',
  advanced: '고급 교과형',
  intermediateImmersion: '중급 몰입형',
  advancedImmersion: '고급 몰입형',
};

interface Candidate {
  track: Track;
  model: Model;
  viaSecondMajor: boolean;
  /** 확실한 과목만 썼으면 0이고, 겨울 과목이나 인정이 불확실한 과목을 쓸수록 커진다. */
  tier: number;
  /** 조건을 채우려면 더 들어야 하는 과목 수다. */
  gap: number;
  /** 이미 들은 과목 중 이 모델에 쓸 수 있는 과목 수다. */
  matched: number;
  complete: boolean;
  path: Path;
  late: TakenCourse[];
  unclear: UnclearCourse[];
  /** 시스템의 이수 가이드만 필수라고 적었는데 낼 과목에 없는 과목이다. */
  guideOnly: GuideOnlyCourse[];
}

/** 모든 장학금을 데이터에 적힌 순서대로 판정한다. */
export function evaluate(
  profile: Profile,
  courses: CourseData,
  programs: ProgramData,
): ProgramResult[] {
  const trackResults = new Map<string, ProgramResult>();
  for (const program of programs.programs) {
    if (program.level) {
      trackResults.set(program.id, evaluateTrack(program.level, program, profile, courses, programs));
    }
  }
  return programs.programs.map(
    (program) =>
      trackResults.get(program.id) ?? evaluateMilestone(program, profile, [...trackResults.values()]),
  );
}

/** 단계마다 오늘 기준으로 접수 전, 접수 중, 마감 중 무엇인지 계산한다. */
export function viewSteps(program: Program, today: string): StepView[] {
  return program.steps.map((step) => {
    const periods = step.periods.map((period) => ({
      ...period,
      state: stateOf(period, today),
      daysLeft: daysBetween(today, period.end),
    }));
    const states = new Set(periods.map((period) => period.state));
    return { step, state: states.size === 1 ? periods[0].state : 'mixed', periods };
  });
}

function evaluateTrack(
  level: Level,
  program: Program,
  profile: Profile,
  courses: CourseData,
  programs: ProgramData,
): ProgramResult {
  const candidates = findCandidates(level, profile, courses, programs);
  const best = candidates[0];
  const findings = [
    ...(best ? courseFindings(level, best, courses, programs) : [noTrackFinding(level, profile, courses)]),
    ...historyFindings(level, profile),
    ...(level === 'basic' ? [] : studentFindings(profile)),
  ];
  const track = best?.track ?? tracksFor(profile, courses)[0].track;
  return {
    programId: program.id,
    status: worst(findings),
    findings,
    best: best?.path ?? null,
    alternatives: candidates.slice(1, 4).map((candidate) => candidate.path),
    contactId: programs.contacts.find((contact) => contact.trackIds.includes(track.id))!.id,
  };
}

function noTrackFinding(level: Level, profile: Profile, courses: CourseData): Finding {
  const names = tracksFor(profile, courses).map(({ track }) => track.name);
  return {
    ruleId: 'department-track',
    status: 'fail',
    message: `지금 학과로 신청할 수 있는 트랙(${names.join(', ')})에는 ${LEVEL_NAMES[level]}이 없습니다.`,
  };
}

/** 트랙, 이수모델, 수강 연도처럼 들은 과목으로 정해지는 조건을 판정한다. */
function courseFindings(
  level: Level,
  best: Candidate,
  courses: CourseData,
  programs: ProgramData,
): Finding[] {
  const nameOf = (id: string) => courses.courses.find((course) => course.id === id)!.name;
  const { path, model, track } = best;
  const findings: Finding[] = [
    best.viaSecondMajor
      ? {
          ruleId: 'second-major',
          status: 'check',
          message: `${track.name} 트랙은 복수전공 학과로만 신청할 수 있는데, 복수전공생을 인정하는지는 공지에 없습니다.`,
        }
      : {
          ruleId: 'department-track',
          status: 'pass',
          message: `${track.name} 트랙은 지금 학과로 신청할 수 있습니다.`,
        },
  ];

  if (!best.complete) {
    const needed = path.missing.map((missing) => describeMissing(missing, nameOf)).join(', ');
    findings.push({
      ruleId: 'model',
      status: 'fail',
      message: `${LEVEL_NAMES[level]} ${model.name}까지 ${needed}이 더 필요합니다.`,
    });
    return findings;
  }

  findings.push({
    ruleId: 'model',
    status: 'pass',
    message: `${LEVEL_NAMES[level]} ${model.name}의 과목을 모두 들었습니다(${path.picked.map(nameOf).join(', ')}).`,
  });

  findings.push(yearFinding(level, best, courses, programs));

  if (best.late.length > 0) {
    const names = best.late.map((course) => nameOf(course.courseId)).join(', ');
    findings.push({
      ruleId: 'round-basis',
      status: 'check',
      message: `겨울계절학기 과목(${names})을 넣어야 조건이 채워집니다. 이번 신청은 ${programs.round.name} 기준이라 인정되는지 확인이 필요합니다.`,
    });
  }
  for (const item of best.unclear) {
    findings.push({
      ruleId: 'unclear-course',
      status: 'check',
      message: `${nameOf(item.courseId)}을 ${track.name} 트랙의 ${SLOT_NAMES[item.slot]} 과목으로 인정하는지가 안내마다 다릅니다.`,
      conflictId: item.conflictId,
    });
  }
  for (const item of best.guideOnly) {
    findings.push({
      ruleId: 'guide-only',
      status: 'check',
      message: `시스템의 이수 가이드에는 ${nameOf(item.courseId)}도 필수로 되어 있는데, 들은 과목에 없습니다.`,
      conflictId: item.conflictId,
    });
  }
  return findings;
}

/** 과목을 언제 들었는지 판정한다. 초급형은 1과목뿐이라 비율이 아니라 연도만 본다. */
function yearFinding(level: Level, best: Candidate, courses: CourseData, programs: ProgramData): Finding {
  const { fromYear, ratio, immersionWeight } = programs.recentRule;
  const { picked, recent, total } = best.path;
  const status = recent >= total * ratio ? 'pass' : 'fail';
  if (level === 'basic') {
    return {
      ruleId: 'basic-year',
      status,
      message:
        status === 'pass'
          ? `${fromYear}학년도 이후에 들은 과목이라 인정됩니다.`
          : `초급형은 ${fromYear}학년도 이후에 들은 과목만 인정되는데, 그 뒤에 들은 초급 과목이 없습니다.`,
    };
  }
  const count = `${fromYear}년 이후 과목이 ${total}과목 중 ${recent}과목`;
  const counting = picked.some((id) => isImmersion(id, courses))
    ? ` 몰입형은 ${immersionWeight}과목으로 셉니다.`
    : '';
  return {
    ruleId: 'recent-half',
    status,
    message:
      status === 'pass'
        ? `${count}이라 50% 이상입니다.${counting}`
        : `${count}이라 50%에 못 미칩니다. ${fromYear}년 이후 과목이 ${best.gap}과목 더 필요합니다.${counting}`,
  };
}

/** 이미 받은 단계와 이번 학기 신청 여부를 판정한다. */
function historyFindings(level: Level, profile: Profile): Finding[] {
  const { received, appliedThisTerm } = profile;
  if (level === 'basic') {
    if (received.includes('intermediate') || received.includes('advanced')) {
      return [
        {
          ruleId: 'basic-after-higher',
          status: 'fail',
          message: '이미 더 높은 단계를 이수해서 초급형은 신청할 수 없습니다.',
        },
      ];
    }
    if (received.includes('basic')) {
      return [{ ruleId: 'same-level', status: 'fail', message: '초급형은 이미 이수 인정을 받았습니다.' }];
    }
    return appliedThisTerm
      ? [
          {
            ruleId: 'basic-after-higher',
            status: 'check',
            message: `이번 학기에 ${LEVEL_NAMES[appliedThisTerm]}을 신청했습니다. 중급형이나 고급형 이수자는 초급형을 신청할 수 없으니 담당 팀에 확인하세요.`,
          },
        ]
      : [];
  }

  const findings: Finding[] = [];
  if (received.includes(level)) {
    findings.push({
      ruleId: 'same-level',
      status: 'fail',
      message: `이미 ${LEVEL_NAMES[level]}을 받아서 같은 단계는 다시 받을 수 없습니다.`,
    });
  } else if (level === 'intermediate' && received.includes('advanced')) {
    findings.push({
      ruleId: 'same-level',
      status: 'fail',
      message: '고급형을 먼저 받으면 중급형은 이어서 받을 수 없습니다.',
    });
  }
  if (appliedThisTerm === level) {
    findings.push({
      ruleId: 'already-applied',
      status: 'pass',
      message: '이미 신청했으니 다시 신청하지 말고 서류 보완만 하면 됩니다.',
    });
  } else if (appliedThisTerm) {
    findings.push({
      ruleId: 'once-per-term',
      status: 'fail',
      message: `이번 학기에 이미 ${LEVEL_NAMES[appliedThisTerm]} 장학금을 신청해서 한 번 더 신청할 수 없습니다.`,
    });
  }
  return findings;
}

/** 학년과 재학 상태를 판정한다. 학교 공지에 분명한 답이 없어서 미달로 단정하지 않는다. */
function studentFindings(profile: Profile): Finding[] {
  const findings: Finding[] = [];
  if (profile.enrollment !== 'enrolled') {
    findings.push({
      ruleId: 'enrollment',
      status: 'check',
      message: '국가 지침에는 휴학생, 졸업생, 졸업유예생에게 장학금을 줄 수 없다고 되어 있습니다. 신청하기 전에 확인이 필요합니다.',
    });
  }
  if (profile.grade < 3) {
    findings.push({
      ruleId: 'grade-track',
      status: 'check',
      message: '1, 2학년은 이수 장학금을 받을 수 있는지 확인이 필요합니다.',
      conflictId: 'grade-limit',
    });
  }
  return findings;
}

function evaluateMilestone(
  program: Program,
  profile: Profile,
  trackResults: ProgramResult[],
): ProgramResult {
  const isSenior = profile.grade >= 4 && profile.enrollment === 'enrolled';
  const finished = profile.received.length > 0;
  const expected = trackResults.some((result) => result.status !== 'fail');
  const findings: Finding[] = [
    {
      ruleId: 'milestone-grade',
      status: isSenior ? 'pass' : 'fail',
      message: isSenior ? '4학년 재학생이라 신청할 수 있습니다.' : '4학년 재학생만 신청할 수 있습니다.',
    },
    {
      ruleId: 'milestone-member',
      status: finished || expected ? 'pass' : 'check',
      message: finished
        ? '부트캠프 이수자입니다.'
        : expected
          ? '지금 들은 과목으로 이수 예정자에 해당합니다.'
          : '지금 들은 과목으로는 이수 예정자인지 알 수 없습니다.',
    },
  ];
  return {
    programId: program.id,
    status: worst(findings),
    findings,
    best: null,
    alternatives: [],
    contactId: 'milestone',
  };
}

/** 신청할 수 있는 모든 트랙과 이수모델을 따져서 가장 가까운 것부터 늘어놓는다. */
function findCandidates(
  level: Level,
  profile: Profile,
  courses: CourseData,
  programs: ProgramData,
): Candidate[] {
  const roundOrder = termOrder(programs.round);
  const inRound = latestOnly(profile.courses.filter((course) => termOrder(course) <= roundOrder));
  const withLate = latestOnly(profile.courses);
  // 확실한 과목만으로 먼저 따지고, 모자랄 때만 겨울 과목과 인정이 불확실한 과목을 차례로 넣어 본다.
  const tiers = [
    { taken: inRound, allowUnclear: false },
    { taken: withLate, allowUnclear: false },
    { taken: inRound, allowUnclear: true },
    { taken: withLate, allowUnclear: true },
  ];

  const candidates: Candidate[] = [];
  for (const { track, viaSecondMajor } of tracksFor(profile, courses)) {
    for (const model of courses.models[level]) {
      let chosen: Candidate | null = null;
      for (const [tier, { taken, allowUnclear }] of tiers.entries()) {
        const candidate = tryModel(track, model, taken, allowUnclear, courses, programs);
        if (!candidate) continue;
        if (candidate.gap === 0) {
          chosen = { ...candidate, viaSecondMajor, tier };
          break;
        }
        if (tier === 0) chosen = { ...candidate, viaSecondMajor, tier };
      }
      if (chosen) candidates.push(chosen);
    }
  }
  return candidates.sort(
    (a, b) =>
      a.gap - b.gap ||
      Number(a.viaSecondMajor) - Number(b.viaSecondMajor) ||
      a.guideOnly.length - b.guideOnly.length ||
      a.tier - b.tier ||
      b.matched - a.matched,
  );
}

/** 이수모델 하나를 들은 과목으로 채워 본다. 이 트랙에 없는 모델이면 null을 돌려준다. */
function tryModel(
  track: Track,
  model: Model,
  taken: TakenCourse[],
  allowUnclear: boolean,
  courses: CourseData,
  programs: ProgramData,
): Omit<Candidate, 'viaSecondMajor' | 'tier'> | null {
  const unclear = courses.unclear.filter((item) => item.trackIds.includes(track.id));
  const slots = (Object.entries(model.needs) as [Slot, number][]).map(([slot, need]) => {
    const extra = allowUnclear
      ? unclear.filter((item) => item.slot === slot).map((item) => item.courseId)
      : [];
    const allowed = [...track.courses[slot], ...extra];
    return { slot, need, allowed, list: taken.filter((course) => allowed.includes(course.courseId)) };
  });
  if (slots.some(({ need, allowed }) => allowed.length < need)) return null;

  const { fromYear, ratio, immersionWeight } = programs.recentRule;
  const weightOf = (course: TakenCourse) =>
    isImmersion(course.courseId, courses) ? immersionWeight : 1;
  const must = model.mustInclude ?? [];
  const isPbl = (course: TakenCourse) => track.pblCourses.includes(course.courseId);
  const guides = courses.guideOnly.filter(
    (item) => item.modelId === model.id && item.trackIds.includes(track.id),
  );
  const leftInGuide = (picked: TakenCourse[]) =>
    guides.filter((item) => !picked.some((course) => course.courseId === item.courseId));

  // 낼 과목은 학생이 고를 수 있으므로, 필수 조건을 지키는 조합 중에서 50% 규칙을 채우고, 이수 가이드까지 지키고,
  // 최근 과목이 많은 것을 차례로 따져 찾는다.
  interface Combo {
    picked: TakenCourse[];
    recent: number;
    total: number;
  }
  const scoreOf = ({ picked, recent, total }: Combo) => [
    Number(recent >= total * ratio),
    -leftInGuide(picked).length,
    recent,
  ];
  const isBetter = (a: Combo, b: Combo) => {
    const [scoreA, scoreB] = [scoreOf(a), scoreOf(b)];
    const index = scoreA.findIndex((value, at) => value !== scoreB[at]);
    return index >= 0 && scoreA[index] > scoreB[index];
  };
  let best: Combo | null = null;
  const walk = (index: number, picked: TakenCourse[]) => {
    if (index < slots.length) {
      const { list, need } = slots[index];
      for (const combo of combinations(list, need)) walk(index + 1, [...picked, ...combo]);
      return;
    }
    if (must.some((id) => !picked.some((course) => course.courseId === id))) return;
    if (model.needsPbl && !picked.some(isPbl)) return;
    const total = sum(picked.map(weightOf));
    const recent = sum(picked.filter((course) => course.year >= fromYear).map(weightOf));
    const combo = { picked, recent, total };
    if (!best || isBetter(combo, best)) best = combo;
  };
  walk(0, []);

  const found = best as Combo | null;
  if (found) {
    const roundOrder = termOrder(programs.round);
    return {
      track,
      model,
      gap: Math.max(0, Math.ceil(found.total * ratio - found.recent)),
      matched: found.picked.length,
      complete: true,
      path: {
        trackId: track.id,
        modelId: model.id,
        picked: found.picked.map((course) => course.courseId),
        missing: [],
        recent: found.recent,
        total: found.total,
      },
      late: found.picked.filter((course) => termOrder(course) > roundOrder),
      unclear: unclear.filter(
        (item) =>
          item.slot in model.needs && found.picked.some((course) => course.courseId === item.courseId),
      ),
      guideOnly: leftInGuide(found.picked),
    };
  }

  const takenIds = new Set(taken.map((course) => course.courseId));
  const missing: Missing[] = [];
  let matched = 0;
  for (const { slot, need, allowed, list } of slots) {
    const mustHere = must.filter((id) => allowed.includes(id));
    const mustLeft = mustHere.filter((id) => !takenIds.has(id));
    const mustTaken = mustHere.length - mustLeft.length;
    const usable = mustTaken + Math.min(list.length - mustTaken, need - mustHere.length);
    matched += usable;
    if (usable < need) {
      missing.push({
        slot,
        count: need - usable,
        must: mustLeft,
        needsPbl: false,
        options: allowed.filter((id) => !takenIds.has(id)),
      });
    }
  }
  if (model.needsPbl && !taken.some(isPbl)) {
    const open = missing.find(({ slot }) => slot === 'advanced' || slot === 'intermediate');
    if (open) {
      open.needsPbl = true;
    } else {
      // 과목 수는 찼지만 PBL이 없으면 한 과목을 PBL로 바꿔야 한다.
      matched -= 1;
      missing.push({ slot: 'advanced', count: 1, must: [], needsPbl: true, options: track.pblCourses });
    }
  }
  return {
    track,
    model,
    gap: sum(missing.map(({ count }) => count)),
    matched,
    complete: false,
    path: { trackId: track.id, modelId: model.id, picked: [], missing, recent: 0, total: 0 },
    late: [],
    unclear: [],
    guideOnly: [],
  };
}

export function describeMissing(missing: Missing, nameOf: (id: string) => string): string {
  const notes = [
    ...missing.must.map((id) => `${nameOf(id)} 필수`),
    ...(missing.needsPbl ? ['교과형 PBL로 1과목'] : []),
  ];
  return `${SLOT_NAMES[missing.slot]}${notes.length > 0 ? `(${notes.join(', ')})` : ''} ${missing.count}과목`;
}

function tracksFor(profile: Profile, courses: CourseData): { track: Track; viaSecondMajor: boolean }[] {
  const { department, secondMajor } = profile;
  const own = courses.tracks.filter((track) => track.departments.includes(department));
  const extra = courses.tracks.filter(
    (track) => secondMajor && track.departments.includes(secondMajor) && !own.includes(track),
  );
  return [
    ...own.map((track) => ({ track, viaSecondMajor: false })),
    ...extra.map((track) => ({ track, viaSecondMajor: true })),
  ];
}

/** 같은 과목을 다시 들었으면 가장 나중에 들은 기록만 남긴다. */
function latestOnly(taken: TakenCourse[]): TakenCourse[] {
  const latest = new Map<string, TakenCourse>();
  for (const course of taken) {
    const before = latest.get(course.courseId);
    if (!before || termOrder(course) > termOrder(before)) latest.set(course.courseId, course);
  }
  return [...latest.values()];
}

function combinations<T>(items: T[], size: number): T[][] {
  if (size === 0) return [[]];
  return items.flatMap((item, index) =>
    combinations(items.slice(index + 1), size - 1).map((rest) => [item, ...rest]),
  );
}

function stateOf(period: Period, today: string): PeriodState {
  if (period.start && today < period.start) return 'upcoming';
  return today > period.end ? 'closed' : 'open';
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
}

const termOrder = (term: Term) => term.year * SEASONS.length + SEASONS.indexOf(term.season);
const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
const isImmersion = (id: string, courses: CourseData) =>
  courses.courses.find((course) => course.id === id)?.kind === 'immersion';
const worst = (findings: Finding[]): Status =>
  STATUS_ORDER[Math.max(...findings.map((finding) => STATUS_ORDER.indexOf(finding.status)))];
