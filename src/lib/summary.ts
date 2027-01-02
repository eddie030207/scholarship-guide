// 고른 조건을 옆 판과 결과 위에 짧게 적는다.
import type { Answers } from './answers.ts';
import { hasUnasked, pickedCourses } from './courses.ts';
import { courseData } from './data.ts';
import { LEVEL_NAMES } from './eligibility.ts';
import type { Enrollment } from './types.ts';
import type { QuestionView } from './view.ts';

export const ENROLLMENT_NAMES: Record<Enrollment, string> = {
  enrolled: '재학',
  leave: '휴학',
  deferred: '졸업유예',
  graduated: '졸업',
};

export interface SummaryLine {
  question: QuestionView;
  title: string;
  /** 아직 답하지 않았으면 null이다. */
  value: string | null;
}

const departmentName = (id: string) => courseData.departments.find((department) => department.id === id)!.name;

export function summarize(answers: Answers): SummaryLine[] {
  const { department, secondMajor, grade, enrollment, received, appliedThisTerm } = answers;
  const ready = department !== null && grade !== null;
  const picked = pickedCourses(answers, courseData);
  const recent = picked.filter(({ id }) => answers.picks[id] !== 'old');
  const isAsked = picked.length > 0 && !hasUnasked(answers, courseData);
  const history = [
    ...received.map((level) => `${LEVEL_NAMES[level]} 받음`),
    ...(appliedThisTerm ? [`${LEVEL_NAMES[appliedThisTerm]} 신청함`] : []),
  ];
  return [
    {
      question: 'major',
      title: '학과',
      value: department && departmentName(department) + (secondMajor ? ` (복수전공 ${departmentName(secondMajor)})` : ''),
    },
    { question: 'year', title: '학년', value: grade === null ? null : `${grade}학년, ${ENROLLMENT_NAMES[enrollment]}` },
    {
      question: 'courses',
      title: '들은 과목',
      value: ready ? `${picked.length}과목` + (isAsked ? ` 중 2026년 ${recent.length}과목` : '') : null,
    },
    { question: 'history', title: '받거나 신청한 것', value: ready ? history.join(', ') || '없음' : null },
  ];
}
