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
}

/** 충족인 것을 먼저, 그다음 확인 필요인 것을 데이터에 적힌 순서대로 살펴본다. */
export function recommend(
  results: ProgramResult[],
  programs: ProgramData,
  profile: Profile,
  today: string,
): Recommendation | null {
  const available = programs.programs.flatMap((program) => {
    const result = results.find((item) => item.programId === program.id)!;
    const steps = remainingSteps(program, profile, today);
    return result.status === 'fail' || steps.length === 0 ? [] : [{ program, status: result.status, steps }];
  });
  const chosen = available.find((item) => item.status === 'pass') ?? available[0];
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
  };
}

/** 조건을 채우지 못했을 때 가장 적은 과목으로 갈 수 있는 단계를 찾는다. */
export function closest(results: ProgramResult[]): ProgramResult | null {
  const left = (result: ProgramResult) =>
    result.best!.missing.reduce((total, missing) => total + missing.count, 0);
  return (
    results
      .filter((result) => result.best && result.best.missing.length > 0)
      .sort((a, b) => left(a) - left(b))[0] ?? null
  );
}

/** 이미 신청한 학생에게는 신청이 끝나도 남은 단계가 있다. */
export const hasApplied = (program: Program, profile: Profile) =>
  program.level !== null && profile.appliedThisTerm === program.level;

/** 신청하지 않은 학생에게는 신청이 끝나면 그 장학금이 끝난 것이다. */
export const hasEnded = (program: Program, profile: Profile, today: string) =>
  !hasApplied(program, profile) && today > lastDay(program.steps[0]);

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

/** 조건을 고르기 전에 보여 주는 이번 학기 공통 일정이다. 중급형과 고급형은 일정이 같다. */
export function termSchedule(programs: ProgramData, today: string): PlannedStep[] {
  const stepsOf = (id: string) => programs.programs.find((program) => program.id === id)!.steps;
  const [apply, supplement] = stepsOf('track-advanced');
  const [basic] = stepsOf('track-basic');
  return [
    { ...apply, name: '중급, 고급 신청' },
    supplement,
    { ...basic, id: 'basic', name: '초급 신청' },
  ]
    .filter((step) => today <= lastDay(step))
    .map((step) => plan(step, today));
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
