// 판정 결과와 오늘 날짜로 학생이 먼저 할 일을 고른다.
import { daysBetween } from './eligibility.ts';
import type { Profile, Program, ProgramData, ProgramResult, Status, Step } from './types.ts';

export interface PlannedStep {
  stepId: string;
  name: string;
  /** 아직 시작하지 않은 단계면 시작하는 날짜다. */
  startsOn: string | null;
  due: string;
  daysLeft: number;
  /** 권장 마감이 지나서, 더 늦은 마감을 적은 안내에만 기대고 있으면 true다. */
  late: boolean;
}

export interface Recommendation {
  programId: string;
  status: Status;
  steps: PlannedStep[];
  /** 한 학기에 한 번만 신청할 수 있어서 함께 따져 봐야 하는 다른 장학금이다. */
  alsoConsider: string[];
  /** 신청은 끝났고, 다음 신청을 준비할 수 있게 지난 일정과 서류를 보여 주는 것이면 true다. */
  ended: boolean;
}

/** 과목을 더 듣거나 빠뜨린 과목을 넣으면 풀리는 까닭이다. 다른 까닭은 이번 학기에 풀리지 않는다. */
const COURSE_RULES = ['model', 'recent-half', 'basic-year'];

const isBlocked = ({ findings }: ProgramResult) =>
  findings.some((finding) => finding.status === 'fail' && !COURSE_RULES.includes(finding.ruleId));

/**
 * 이미 신청한 장학금이 있으면 과목이 모자라 보여도 그 남은 일정을 먼저 알린다.
 * 없으면 장학금을 초급형보다 먼저 권한다. 초급형은 돈이 나오지 않고 마감도 늦기 때문이다.
 * 신청할 수 있는 것이 모두 끝났으면, 조건이 되는 장학금을 끝난 것으로 표시해 돌려준다.
 */
export function recommend(
  results: ProgramResult[],
  programs: ProgramData,
  profile: Profile,
  today: string,
): Recommendation | null {
  const suitable = programs.programs.flatMap((program) => {
    const { status } = results.find((item) => item.programId === program.id)!;
    const isSuitable =
      hasApplied(program, profile) ||
      (status !== 'fail' && !(program.level === 'basic' && profile.appliedThisTerm));
    return isSuitable ? [{ program, status, steps: remainingSteps(program, profile, today) }] : [];
  });
  const open = suitable.filter(({ steps }) => steps.length > 0);
  const ended = open.length === 0;
  // 이미 신청한 학생에게는 지난 신청을 다시 보여 주지 않는다.
  if (ended && profile.appliedThisTerm) return null;
  // 마일스톤은 이수 예정자로 확인될 때만 끝난 것으로 보여 준다. 과목이 모자란 학생에게는 더 들을 과목을 알려야 한다.
  const available = ended
    ? suitable
        .filter(({ program, status }) => program.level !== null || status === 'pass')
        .map((item) => ({ ...item, steps: item.program.steps.map((step) => plan(step, today)) }))
    : open;
  const rank = ({ program, status }: (typeof available)[number]) =>
    hasApplied(program, profile) ? 0 : (program.level === 'basic' ? 3 : 1) + (status === 'pass' ? 0 : 1);
  const [chosen] = [...available].sort((a, b) => rank(a) - rank(b));
  if (!chosen) return null;

  const isScholarship = (program: Program) => program.level === 'intermediate' || program.level === 'advanced';
  return {
    programId: chosen.program.id,
    status: chosen.status,
    steps: chosen.steps,
    alsoConsider: isScholarship(chosen.program)
      ? available
          .filter((item) => item !== chosen && isScholarship(item.program))
          .map((item) => item.program.id)
      : [],
    ended,
  };
}

/** 조건을 채우지 못했을 때 가장 적은 과목으로 갈 수 있는 단계를 찾는다. */
export function closest(results: ProgramResult[]): ProgramResult | null {
  const left = (result: ProgramResult) =>
    result.best!.missing.reduce((total, missing) => total + missing.count, 0);
  return (
    results
      .filter((result) => result.best && result.best.missing.length > 0 && !isBlocked(result))
      .sort((a, b) => left(a) - left(b))[0] ?? null
  );
}

/** 이미 신청한 학생에게는 신청이 끝나도 남은 단계가 있다. */
export const hasApplied = (program: Program, profile: Profile) =>
  program.level !== null && profile.appliedThisTerm === program.level;

/** 신청하지 않은 학생에게는 신청이 끝나면 그 장학금이 끝난 것이다. */
export const hasEnded = (program: Program, profile: Profile, today: string) =>
  !hasApplied(program, profile) && today > lastDay(program.steps[0]);

/** 신청은 끝났지만 뒤의 단계가 남은 장학금이다. 신청한 학생이 할 일을 놓치지 않게 신청했는지 물어봐야 한다. */
export function askIfApplied(
  results: ProgramResult[],
  programs: ProgramData,
  profile: Profile,
  today: string,
): { program: Program; next: PlannedStep }[] {
  if (profile.appliedThisTerm) return [];
  return programs.programs.flatMap((program) => {
    const result = results.find((item) => item.programId === program.id)!;
    const next = program.steps.slice(1).find((step) => today <= lastDay(step));
    return !isBlocked(result) && hasEnded(program, profile, today) && next
      ? [{ program, next: plan(next, today) }]
      : [];
  });
}

/** 이미 신청했으면 남은 단계만, 아직이면 신청이 열려 있을 때만 전체 단계를 돌려준다. */
function remainingSteps(program: Program, profile: Profile, today: string): PlannedStep[] {
  if (hasEnded(program, profile, today)) return [];
  const steps = hasApplied(program, profile) ? program.steps.slice(1) : program.steps;
  return steps.filter((step) => today <= lastDay(step)).map((step) => plan(step, today));
}

function plan(step: Step, today: string): PlannedStep {
  const due = dueOf(step, today);
  return {
    stepId: step.id,
    name: step.name,
    startsOn: startOf(step, today),
    due,
    daysLeft: daysBetween(today, due),
    late: today > step.safeBy,
  };
}

/** 조건을 고르기 전에 보여 주는, 일정이 남은 장학금이다. 모두 끝났거나 아직 오늘 날짜를 모르면 이름과 금액만 남긴다. */
export function termPrograms(programs: ProgramData, today: string | null): { program: Program; steps: PlannedStep[] }[] {
  const open = today ? programs.programs.filter((program) => program.steps.some((step) => today <= lastDay(step))) : [];
  return today && open.length > 0
    ? open.map((program) => ({ program, steps: program.steps.map((step) => plan(step, today)) }))
    : programs.programs.filter(({ level }) => level !== null).map((program) => ({ program, steps: [] }));
}

/** 안내마다 마감이 다르면 가장 늦은 날짜다. */
const lastDay = (step: Step) => step.periods.map((period) => period.end).sort().at(-1)!;

/** 평소에는 권장 마감을, 그 날짜가 지나면 남아 있는 가장 늦은 마감을 돌려준다. */
export const dueOf = (step: Step, today: string) => (today <= step.safeBy ? step.safeBy : lastDay(step));

/** 안내마다 시작일이 다르면 늦은 쪽을 쓰고, 이미 시작했으면 null을 돌려준다. */
export function startOf(step: Step, today: string): string | null {
  const latest = step.periods.map((period) => period.start ?? '').sort().at(-1)!;
  return latest > today ? latest : null;
}
