// 화면에서 고른 답을 계산에 쓰는 형태로 바꾼다.
import type { CourseInfo, Department, Enrollment, Level, Profile, Term } from './types.ts';

export type PickTerm = 'recent' | 'old' | 'summer' | 'winter';

/** 50% 규칙은 2026학년도 전과 후만 가르므로, 기억하기 어려운 학기까지는 묻지 않는다. */
export const PICK_TERMS: Record<PickTerm, Term> = {
  recent: { year: 2026, season: 'fall' },
  old: { year: 2025, season: 'fall' },
  summer: { year: 2026, season: 'summer' },
  winter: { year: 2026, season: 'winter' },
};

/** 언제 들었는지 물을 때 누른 과목과 누르지 않은 과목을 각각 어느 시기로 볼지 정한다. */
export const TERM_CHOICES: Record<CourseInfo['kind'], { on: PickTerm; off: PickTerm }> = {
  regular: { on: 'recent', off: 'old' },
  immersion: { on: 'winter', off: 'summer' },
};

export interface Answers {
  department: Department | null;
  secondMajor: Department | null;
  grade: number | null;
  enrollment: Enrollment;
  /** 들은 과목과 들은 시기다. 언제 들었는지 아직 묻지 않았으면 null이다. */
  picks: Record<string, PickTerm | null>;
  received: Level[];
  appliedThisTerm: Profile['appliedThisTerm'];
}

export const EMPTY_ANSWERS: Answers = {
  department: null,
  secondMajor: null,
  grade: null,
  enrollment: 'enrolled',
  picks: {},
  received: [],
  appliedThisTerm: null,
};

/** 처음 온 사람이 결과 모양을 바로 볼 수 있게 채워 주는 예시다. */
export const SAMPLE_ANSWERS: Answers = {
  ...EMPTY_ANSWERS,
  department: 'cse',
  grade: 4,
  picks: {
    'intro-ai': 'old',
    'computer-algorithm': 'old',
    'computer-network': 'old',
    'ai-sprint': 'recent',
    'embedded-system': 'recent',
    'cloud-computing': 'recent',
    'intelligent-iot': 'recent',
  },
};

/** 예시는 이날 본 결과로 고정한다. 마감이 지난 뒤에 처음 온 사람도 일정과 할 일을 볼 수 있다. */
export const SAMPLE_DAY = '2027-01-02';

/** 학과와 학년을 고르기 전에는 계산할 수 없으므로 null을 돌려준다. */
export function toProfile(answers: Answers): Profile | null {
  const { department, grade, picks, ...rest } = answers;
  if (!department || !grade) return null;
  return {
    ...rest,
    department,
    grade,
    courses: Object.entries(picks).flatMap(([courseId, pick]) => (pick ? [{ courseId, ...PICK_TERMS[pick] }] : [])),
  };
}
