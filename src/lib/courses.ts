// 고른 학과에서 신청할 수 있는 과목만 추린다. 과목 수를 세는 곳은 모두 이 목록을 기준으로 해야 화면마다 숫자가 같다.
import { TERM_CHOICES, type Answers } from './answers.ts';
import type { CourseData, CourseInfo } from './types.ts';

/** 신청할 수 있는 트랙의 과목만 가나다순으로 모은다. */
export function coursesFor({ department, secondMajor }: Answers, { tracks, unclear, courses }: CourseData): CourseInfo[] {
  const open = tracks.filter((track) =>
    track.departments.some((item) => item === department || item === secondMajor),
  );
  const ids = new Set([
    ...open.flatMap((track) => Object.values(track.courses).flat()),
    ...unclear
      .filter((item) => open.some((track) => item.trackIds.includes(track.id)))
      .map((item) => item.courseId),
  ]);
  return courses.filter((course) => ids.has(course.id)).sort((a, b) => a.name.localeCompare(b.name, 'ko'));
}

/** 들었다고 고른 과목이다. 학과를 바꾸기 전에 고른 과목은 남아 있어도 넣지 않는다. */
export const pickedCourses = (answers: Answers, courses: CourseData) =>
  coursesFor(answers, courses).filter((course) => course.id in answers.picks);

const unaskedCourses = (answers: Answers, courses: CourseData) =>
  pickedCourses(answers, courses).filter((course) => answers.picks[course.id] === null);

/** 언제 들었는지 묻지 않고 결과를 보여 주면 틀린 판정이 나온다. */
export const hasUnasked = (answers: Answers, courses: CourseData) => unaskedCourses(answers, courses).length > 0;

/** 언제 들었는지 묻는 화면을 보여 준 뒤에는, 누르지 않은 과목도 답한 것으로 본다. */
export const fillUnasked = (answers: Answers, courses: CourseData): Answers['picks'] => ({
  ...answers.picks,
  ...Object.fromEntries(unaskedCourses(answers, courses).map(({ id, kind }) => [id, TERM_CHOICES[kind].off])),
});
