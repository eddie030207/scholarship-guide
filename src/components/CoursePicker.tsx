import { TERM_CHOICES, type Answers } from '../lib/answers.ts';
import { coursesFor, pickedCourses } from '../lib/courses.ts';
import { courseData } from '../lib/data.ts';
import type { CourseInfo } from '../lib/types.ts';

interface Props {
  answers: Answers;
  onChange: (picks: Answers['picks']) => void;
}

const GROUPS: { kind: CourseInfo['kind']; title: string }[] = [
  { kind: 'regular', title: '교과형 과목' },
  { kind: 'immersion', title: '몰입형 과목(계절학기 PBL)' },
];

const TERM_QUESTIONS: Record<CourseInfo['kind'], { title: string; help: string }> = {
  regular: {
    title: '이 중 2026년에 들은 과목을 눌러 주세요',
    help: '장학금 조건에 2026년 이후 과목의 비율이 있어서 묻습니다. 누르지 않은 과목은 2025년까지 들은 것으로 계산합니다.',
  },
  immersion: {
    title: '이번 겨울 계절학기에 듣는 과목을 눌러 주세요',
    help: '누르지 않은 과목은 2026년 여름에 들은 것으로 계산합니다.',
  },
};

/** 들은 과목을 모두 고른다. 언제 들었는지는 다음 화면에서 고른 과목만 놓고 묻는다. */
export function CoursePicker({ answers, onChange }: Props) {
  const { picks } = answers;
  const courses = coursesFor(answers, courseData);
  const toggle = (id: string) => {
    const { [id]: current, ...others } = picks;
    onChange(current === undefined ? { ...picks, [id]: null } : others);
  };
  return GROUPS.map(({ kind, title }) => (
    <Keywords
      key={kind}
      legend={title}
      courses={courses.filter((course) => course.kind === kind)}
      isOn={(id) => id in picks}
      onToggle={toggle}
    />
  ));
}

/** 고른 과목에 교과형과 몰입형이 섞여 있으면 질문이 둘이다. */
export const termQuestions = (answers: Answers) => {
  const picked = pickedCourses(answers, courseData);
  return GROUPS.map(({ kind }) => ({
    kind,
    ...TERM_QUESTIONS[kind],
    courses: picked.filter((course) => course.kind === kind),
  })).filter(({ courses }) => courses.length > 0);
};

/** 고른 과목만 놓고 언제 들었는지 묻는다. 첫 질문은 화면 제목이 대신 묻는다. */
export function TermPicker({ answers, onChange }: Props) {
  const { picks } = answers;
  return termQuestions(answers).map(({ kind, title, help, courses }, index) => {
    const { on, off } = TERM_CHOICES[kind];
    return (
      <Keywords
        key={kind}
        legend={title}
        help={index === 0 ? undefined : help}
        isTitled={index === 0}
        courses={courses}
        isOn={(id) => picks[id] === on}
        onToggle={(id) => onChange({ ...picks, [id]: picks[id] === on ? off : on })}
      />
    );
  });
}

interface KeywordsProps {
  legend: string;
  help?: string;
  /** 화면 제목이 이미 같은 것을 묻고 있으면 이름을 눈에 보이지 않게 둔다. */
  isTitled?: boolean;
  courses: CourseInfo[];
  isOn: (id: string) => boolean;
  onToggle: (id: string) => void;
}

/** 과목 이름을 눌러서 여러 개 고른다. */
function Keywords({ legend, help, isTitled, courses, isOn, onToggle }: KeywordsProps) {
  return (
    <fieldset className="choice">
      <legend className={isTitled ? 'visually-hidden' : undefined}>{legend}</legend>
      {help && <p className="quiet">{help}</p>}
      <div className="keywords">
        {courses.map(({ id, name }) => (
          <label key={id}>
            <input type="checkbox" checked={isOn(id)} onChange={() => onToggle(id)} />
            {name}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
