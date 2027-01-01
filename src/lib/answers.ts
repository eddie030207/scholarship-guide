// 화면에서 고른 답을 계산에 쓰는 형태로 바꾼다.
import type { CourseInfo, Department, Enrollment, Level, Profile, Term } from './types.ts';

export type PickTerm = 'recent' | 'old' | 'summer' | 'winter';

/** 50% 규칙은 2026학년도 전과 후만 가르므로, 기억하기 어려운 학기까지는 묻지 않는다. */
export const PICK_TERMS: Record<PickTerm, { label: string; term: Term }> = {
  recent: { label: '2026년', term: { year: 2026, season: 'fall' } },
  old: { label: '2025년까지', term: { year: 2025, season: 'fall' } },
  summer: { label: '2026 여름', term: { year: 2026, season: 'summer' } },
  winter: { label: '이번 겨울', term: { year: 2026, season: 'winter' } },
};

export const pickTermsFor = (kind: CourseInfo['kind']): PickTerm[] =>
  kind === 'immersion' ? ['summer', 'winter'] : ['recent', 'old'];

export interface Answers {
  department: Department | null;
  secondMajor: Department | null;
  grade: number | null;
  enrollment: Enrollment;
  picks: Record<string, PickTerm>;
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
    courses: Object.entries(picks).map(([courseId, pick]) => ({ courseId, ...PICK_TERMS[pick].term })),
  };
}
