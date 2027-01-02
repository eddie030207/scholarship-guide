import { useId } from 'react';
import type { Answers } from '../lib/answers.ts';
import { copy, fill } from '../lib/copy.ts';
import { pickedCourses } from '../lib/courses.ts';
import { courseData } from '../lib/data.ts';
import { LEVEL_NAMES } from '../lib/eligibility.ts';
import type { Department, Enrollment, Level } from '../lib/types.ts';
import { QUESTIONS, type QuestionView } from '../lib/view.ts';
import { CoursePicker, TermPicker, termQuestions } from './CoursePicker.tsx';
import { Icon } from './icons.tsx';

interface Props {
  view: QuestionView;
  answers: Answers;
  onChange: (changes: Partial<Answers>) => void;
}

const DEPARTMENTS = courseData.departments.map(({ id, name }) => ({ value: id, label: name }));
/** 복수전공은 전공까지 나누어 물어도 모두 확인 필요로 나오므로 한 번만 묻는다. */
const SECOND_MAJORS = DEPARTMENTS.filter(({ value }) => value !== 'other' && value !== 'design');
const GRADES = [1, 2, 3, 4].map((grade) => ({
  value: grade,
  label: grade === 4 ? copy.year.lastGrade : fill(copy.year.grade, { 학년: grade }),
}));
const ENROLLMENTS = (['enrolled', 'leave', 'deferred', 'graduated'] satisfies Enrollment[]).map((value) => ({
  value: value as Enrollment,
  label: copy.year[value],
}));
const LEVELS = (Object.keys(LEVEL_NAMES) as Level[]).map((value) => ({ value, label: LEVEL_NAMES[value] }));

/** 한 화면에서 한 가지만 묻는다. */
export function Question({ view, answers, onChange, hasResult }: Props & { hasResult: boolean }) {
  // 고른 과목이 없으면 언제 들었는지는 묻지 않는다.
  const hasCourses = pickedCourses(answers, courseData).length > 0;
  const questions = QUESTIONS.filter((question) => question !== 'when' || hasCourses);
  const index = questions.indexOf(view);
  const number = QUESTIONS.indexOf(view) + 1;
  const { title, help } = view === 'when' ? termQuestions(answers)[0] : copy[view];
  const blocked =
    (view === 'major' && !answers.department && copy.major.required) ||
    (view === 'year' && !answers.grade && copy.year.required);
  return (
    <form className="question" onSubmit={(event) => event.preventDefault()}>
      <div className="steps">
        <a className="icon-button" href={`#${questions[index - 1] ?? 'start'}`} aria-label={copy.common.back}>
          <Icon name="back" />
        </a>
        <div
          className="progress"
          role="progressbar"
          aria-label={copy.common.progress}
          aria-valuemin={1}
          aria-valuemax={QUESTIONS.length}
          aria-valuenow={number}
        >
          <span style={{ width: `${(number / QUESTIONS.length) * 100}%` }} />
        </div>
        <a className="icon-button" href="#ask" aria-label={copy.common.ask}>
          <Icon name="chat" />
        </a>
      </div>
      <h1>{title}</h1>
      <p className="lead">{help}</p>
      <Fields view={view} answers={answers} onChange={onChange} />
      <div className="move">
        {hasResult && view !== 'history' && (
          <a className="button" data-kind="soft" href="#result">
            {copy.common.result}
          </a>
        )}
        {blocked ? (
          <button className="button" type="button" disabled>
            {blocked}
          </button>
        ) : (
          <a className="button" href={`#${questions[index + 1] ?? 'result'}`}>
            {nextLabel(view, answers)}
          </a>
        )}
      </div>
    </form>
  );
}

function nextLabel(view: QuestionView, answers: Answers): string {
  const picked = pickedCourses(answers, courseData);
  switch (view) {
    case 'courses':
      return picked.length > 0 ? fill(copy.courses.next, { '과목 수': picked.length }) : copy.courses.none;
    case 'when':
      return picked.every(({ id }) => answers.picks[id] === 'old') ? copy.when.none : copy.common.next;
    case 'history':
      return copy.common.result;
    default:
      return copy.common.next;
  }
}

function Fields({ view, answers, onChange }: Props) {
  const { department, secondMajor, grade, enrollment, received, appliedThisTerm } = answers;
  switch (view) {
    case 'major':
      return (
        <>
          <Choice
            legend={copy.major.title}
            isTitled
            options={DEPARTMENTS}
            value={department}
            onChange={(value) => onChange({ department: value, secondMajor: null })}
          />
          {department && (
            <Choice
              legend={copy.major.second}
              options={[
                { value: null as Department | null, label: copy.major.noSecond },
                ...SECOND_MAJORS.filter(({ value }) => value !== department),
              ]}
              value={secondMajor}
              onChange={(value) => onChange({ secondMajor: value })}
            />
          )}
        </>
      );
    case 'year':
      return (
        <>
          <Choice
            legend={copy.year.title}
            isTitled
            columns={2}
            options={GRADES}
            value={grade}
            onChange={(value) => onChange({ grade: value })}
          />
          <Choice
            legend={copy.year.enrollment}
            columns={2}
            options={ENROLLMENTS}
            value={enrollment}
            onChange={(value) => onChange({ enrollment: value })}
          />
        </>
      );
    case 'courses':
      return <CoursePicker answers={answers} onChange={(picks) => onChange({ picks })} />;
    case 'when':
      return <TermPicker answers={answers} onChange={(picks) => onChange({ picks })} />;
    case 'history':
      return (
        <>
          <fieldset className="choice">
            <legend>{copy.history.received}</legend>
            <div className="options" data-columns="3">
              {LEVELS.map(({ value, label }) => (
                <label key={value}>
                  <input
                    type="checkbox"
                    checked={received.includes(value)}
                    onChange={(event) =>
                      onChange({
                        received: event.target.checked
                          ? [...received, value]
                          : received.filter((level) => level !== value),
                      })
                    }
                  />
                  <span>{label}</span>
                  <Icon name="check" />
                </label>
              ))}
            </div>
          </fieldset>
          <Choice
            legend={copy.history.applied}
            columns={3}
            options={[
              { value: null, label: copy.history.none },
              { value: 'intermediate' as const, label: LEVEL_NAMES.intermediate },
              { value: 'advanced' as const, label: LEVEL_NAMES.advanced },
            ]}
            value={appliedThisTerm}
            onChange={(value) => onChange({ appliedThisTerm: value })}
          />
        </>
      );
  }
}

interface ChoiceProps<T> {
  legend: string;
  options: { value: T; label: string }[];
  value: T | null;
  onChange: (value: T) => void;
  /** 화면 제목이 이미 같은 것을 묻고 있으면 이름을 눈에 보이지 않게 둔다. */
  isTitled?: boolean;
  /** 짧은 답은 한 줄에 여러 개 놓는다. */
  columns?: 2 | 3;
}

/** 하나만 고르는 단추 묶음이다. 겉모양만 단추이고 실제로는 라디오라서 화살표 키로 움직인다. */
function Choice<T extends string | number | null>(props: ChoiceProps<T>) {
  const { legend, options, value, onChange, isTitled, columns } = props;
  const name = useId();
  return (
    <fieldset className="choice">
      <legend className={isTitled ? 'visually-hidden' : undefined}>{legend}</legend>
      <div className="options" data-columns={columns}>
        {options.map((option) => (
          <label key={String(option.value)}>
            <input
              type="radio"
              name={name}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
            />
            <span>{option.label}</span>
            <Icon name="check" />
          </label>
        ))}
      </div>
    </fieldset>
  );
}
