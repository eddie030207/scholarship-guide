import { TERM_CHOICES, type Answers } from '../lib/answers.ts';
import { copy } from '../lib/copy.ts';
import { coursesFor, pickedCourses } from '../lib/courses.ts';
import { courseData } from '../lib/data.ts';
import type { CourseInfo } from '../lib/types.ts';

interface Props {
  answers: Answers;
  onChange: (picks: Answers['picks']) => void;
}

const KINDS: CourseInfo['kind'][] = ['regular', 'immersion'];

const TERM_QUESTIONS: Record<CourseInfo['kind'], { title: string; help: string }> = {
  regular: { title: copy.when.title, help: copy.when.help },
  immersion: { title: copy.when.winterTitle, help: copy.when.winterHelp },
};

/** 들은 과목을 모두 고른다. 언제 들었는지는 다음 화면에서 고른 과목만 놓고 묻는다. */
export function CoursePicker({ answers, onChange }: Props) {
  const { picks } = answers;
  const courses = coursesFor(answers, courseData);
  const toggle = (id: string) => {
    const { [id]: current, ...others } = picks;
    onChange(current === undefined ? { ...picks, [id]: null } : others);
  };
  return (
    <>
      {KINDS.map((kind) => (
        <Keywords
          key={kind}
          legend={copy.courses[kind]}
          courses={courses.filter((course) => course.kind === kind)}
          isOn={(id) => id in picks}
          onToggle={toggle}
        />
      ))}
      <p className="quiet">{copy.courses.other}</p>
    </>
  );
}

/** 고른 과목에 교과형과 몰입형이 섞여 있으면 질문이 둘이다. */
export const termQuestions = (answers: Answers) => {
  const picked = pickedCourses(answers, courseData);
  return KINDS.map((kind) => ({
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
