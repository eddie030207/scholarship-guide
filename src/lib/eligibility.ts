// 장학금 자격을 규칙 데이터로 계산한다. AI를 쓰지 않고, 입력한 내용은 이 함수 밖으로 나가지 않는다.
// 학교 공지에 분명히 적힌 조건만 미달로 판정하고, 안내가 엇갈리거나 없으면 확인 필요로 둔다.
import { copy, fill } from './copy.ts';
import type {
  CourseData,
  Department,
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

const { reasons, words } = copy;

export const LEVEL_NAMES: Record<Level, string> = {
  basic: words.basic,
  intermediate: words.intermediate,
  advanced: words.advanced,
};

export const SLOT_NAMES: Record<Slot, string> = {
  beginner: words.beginnerSlot,
  intermediate: words.intermediateSlot,
  advanced: words.advancedSlot,
  intermediateImmersion: words.intermediateImmersionSlot,
  advancedImmersion: words.advancedImmersionSlot,
};

/** 트랙을 신청할 수 있다고 보는 까닭이다. 뒤로 갈수록 불확실하다. */
const BASES = ['own', 'unclear', 'secondMajor'] as const;

interface OpenTrack {
  track: Track;
  basis: (typeof BASES)[number];
  /** 대상인지가 안내마다 다르면 그 충돌의 번호다. */
  conflictId?: string;
}

interface Candidate extends OpenTrack {
  model: Model;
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
    message: fill(reasons.noTrack, { '트랙 목록': names.join(', '), 단계: LEVEL_NAMES[level] }),
  };
}

function trackFinding({ track, basis, conflictId }: OpenTrack): Finding {
  const name = { 트랙: track.name };
  switch (basis) {
    case 'own':
      return { ruleId: 'department-track', status: 'pass', message: fill(reasons.track, name) };
    case 'unclear':
      return { ruleId: 'department-track', status: 'check', message: fill(reasons.unclearTrack, name), conflictId };
    case 'secondMajor':
      return { ruleId: 'second-major', status: 'check', message: fill(reasons.secondMajor, name) };
  }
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
  const findings: Finding[] = [trackFinding(best)];

  const target = { 단계: LEVEL_NAMES[level], 이수모델: model.name };
  if (!best.complete) {
    const needed = path.missing.map((missing) => describeMissing(missing, nameOf)).join(', ');
    findings.push({
      ruleId: 'model',
      status: 'fail',
      message: fill(reasons.modelMissing, { ...target, '모자란 과목': needed }),
    });
    return findings;
  }

  findings.push({
    ruleId: 'model',
    status: 'pass',
    message: fill(reasons.model, { ...target, '과목 목록': path.picked.map(nameOf).join(', ') }),
  });

  findings.push(yearFinding(level, best, courses, programs));

  if (best.late.length > 0) {
    const names = best.late.map((course) => nameOf(course.courseId)).join(', ');
    findings.push({
      ruleId: 'round-basis',
      status: 'check',
      message: fill(reasons.winter, { '과목 목록': names, 학기: programs.round.name }),
    });
  }
  for (const item of best.unclear) {
    findings.push({
      ruleId: 'unclear-course',
      status: 'check',
      message: fill(reasons.unclear, {
        과목: nameOf(item.courseId),
        트랙: track.name,
        '과목 종류': SLOT_NAMES[item.slot],
      }),
      conflictId: item.conflictId,
    });
  }
  for (const item of best.guideOnly) {
    findings.push({
      ruleId: 'guide-only',
      status: 'check',
      message: fill(reasons.guideOnly, { 과목: nameOf(item.courseId) }),
      conflictId: item.conflictId,
    });
  }
  return findings;
}

/** 과목을 언제 들었는지 판정한다. 초급형은 1과목뿐이라 비율이 아니라 연도만 본다. */
function yearFinding(level: Level, best: Candidate, courses: CourseData, programs: ProgramData): Finding {
  const { picked, recent, total } = best.path;
  const status = recent >= total * programs.recentRule.ratio ? 'pass' : 'fail';
  if (level === 'basic') {
    return { ruleId: 'basic-year', status, message: status === 'pass' ? reasons.basicYear : reasons.basicYearMissing };
  }
  const message = fill(status === 'pass' ? reasons.recent : reasons.recentMissing, {
    전체: total,
    최근: recent,
    '모자란 수': best.gap,
  });
  const hasImmersion = picked.some((id) => isImmersion(id, courses));
  return { ruleId: 'recent-half', status, message: hasImmersion ? `${message} ${reasons.immersion}` : message };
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
          message: reasons.basicAfterHigher,
        },
      ];
    }
    if (received.includes('basic')) {
      return [{ ruleId: 'same-level', status: 'fail', message: reasons.basicReceived }];
    }
    return appliedThisTerm
      ? [
          {
            ruleId: 'basic-after-higher',
            status: 'check',
            message: fill(reasons.basicWhileApplied, { 단계: LEVEL_NAMES[appliedThisTerm] }),
          },
        ]
      : [];
  }

  const findings: Finding[] = [];
  if (received.includes(level)) {
    findings.push({
      ruleId: 'same-level',
      status: 'fail',
      message: fill(reasons.received, { 단계: LEVEL_NAMES[level] }),
    });
  } else if (level === 'intermediate' && received.includes('advanced')) {
    findings.push({
      ruleId: 'same-level',
      status: 'fail',
      message: reasons.advancedFirst,
    });
  }
  if (appliedThisTerm === level) {
    findings.push({
      ruleId: 'already-applied',
      status: 'pass',
      message: reasons.applied,
    });
  } else if (appliedThisTerm) {
    findings.push({
      ruleId: 'once-per-term',
      status: 'fail',
      message: fill(reasons.oncePerTerm, { 단계: LEVEL_NAMES[appliedThisTerm] }),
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
      message: reasons.enrollment,
    });
  }
  if (profile.grade < 3) {
    findings.push({
      ruleId: 'grade-track',
      status: 'check',
      message: reasons.lowGrade,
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
      message: isSenior ? reasons.senior : reasons.notSenior,
    },
    {
      ruleId: 'milestone-member',
      status: finished || expected ? 'pass' : 'check',
      message: finished ? reasons.finished : expected ? reasons.expected : reasons.unknownMember,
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
  for (const open of tracksFor(profile, courses)) {
    for (const model of courses.models[level]) {
      let chosen: Candidate | null = null;
      for (const [tier, { taken, allowUnclear }] of tiers.entries()) {
        const candidate = tryModel(open.track, model, taken, allowUnclear, courses, programs);
        if (!candidate) continue;
        if (candidate.gap === 0) {
          chosen = { ...candidate, ...open, tier };
          break;
        }
        if (tier === 0) chosen = { ...candidate, ...open, tier };
      }
      if (chosen) candidates.push(chosen);
    }
  }
  return candidates.sort(
    (a, b) =>
      a.gap - b.gap ||
      BASES.indexOf(a.basis) - BASES.indexOf(b.basis) ||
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
): Omit<Candidate, 'basis' | 'tier'> | null {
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
    ...missing.must.map((id) => fill(words.must, { 과목: nameOf(id) })),
    ...(missing.needsPbl ? [words.pbl] : []),
  ];
  return fill(words.missing, {
    '과목 종류': SLOT_NAMES[missing.slot],
    조건: notes.length > 0 ? `(${notes.join(', ')})` : '',
    '모자란 수': missing.count,
  });
}

/** 신청할 수 있는 트랙을 확실한 것부터 늘어놓는다. */
export function tracksFor(
  { department, secondMajor }: { department: Department | null; secondMajor: Department | null },
  { tracks, unclearDepartments }: CourseData,
): OpenTrack[] {
  const open = tracks.flatMap((track): OpenTrack[] => {
    if (department && track.departments.includes(department)) return [{ track, basis: 'own' }];
    const unclear = unclearDepartments.find(
      (item) => item.department === department && item.trackIds.includes(track.id),
    );
    if (unclear) return [{ track, basis: 'unclear', conflictId: unclear.conflictId }];
    return secondMajor && track.departments.includes(secondMajor) ? [{ track, basis: 'secondMajor' }] : [];
  });
  return open.sort((a, b) => BASES.indexOf(a.basis) - BASES.indexOf(b.basis));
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
