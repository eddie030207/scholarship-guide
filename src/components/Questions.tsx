import { useId } from 'react';
import type { Answers } from '../lib/answers.ts';
import { pickedCourses } from '../lib/courses.ts';
import { courseData } from '../lib/data.ts';
import { LEVEL_NAMES } from '../lib/eligibility.ts';
import { ENROLLMENT_NAMES } from '../lib/summary.ts';
import type { Department, Enrollment, Level } from '../lib/types.ts';
import { QUESTIONS, type QuestionView } from '../lib/view.ts';
import { CoursePicker, TermPicker, termQuestions } from './CoursePicker.tsx';
import { Icon } from './icons.tsx';

interface Props {
  view: QuestionView;
  answers: Answers;
  onChange: (changes: Partial<Answers>) => void;
}

const COPY: Record<Exclude<QuestionView, 'when'>, { title: string; help: string }> = {
  major: { title: '어느 학과인가요?', help: '학과마다 신청할 수 있는 트랙이 다릅니다.' },
  year: { title: '몇 학년인가요?', help: '마일스톤 장학금은 4학년 재학생만 신청할 수 있습니다.' },
  courses: {
    title: '들은 과목을 모두 눌러 주세요',
    help: '고른 학과의 부트캠프 과목입니다. F를 받았거나 수강을 취소한 과목은 빼 주세요.',
  },
  history: {
    title: '이미 받거나 신청한 것이 있나요?',
    help: '이번 학기에 신청했다면 꼭 골라 주세요. 서류 내는 날짜를 알려 드립니다.',
  },
};

const DEPARTMENTS = courseData.departments.map(({ id, name }) => ({ value: id, label: name }));
const GRADES = [1, 2, 3, 4].map((grade) => ({ value: grade, label: grade === 4 ? '4학년 이상' : `${grade}학년` }));
const ENROLLMENTS = (Object.keys(ENROLLMENT_NAMES) as Enrollment[]).map((value) => ({
  value,
  label: ENROLLMENT_NAMES[value],
}));
const LEVELS = (Object.keys(LEVEL_NAMES) as Level[]).map((value) => ({ value, label: LEVEL_NAMES[value] }));

/** 한 화면에서 한 가지만 묻는다. */
export function Question({ view, answers, onChange }: Props) {
  const number = QUESTIONS.indexOf(view) + 1;
  const { title, help } = view === 'when' ? termQuestions(answers)[0] : COPY[view];
  return (
    <form className="question" onSubmit={(event) => event.preventDefault()}>
      <div
        className="progress"
        role="progressbar"
        aria-label="질문 진행"
        aria-valuemin={1}
        aria-valuemax={QUESTIONS.length}
        aria-valuenow={number}
      >
        {QUESTIONS.map((question, index) => (
          <span key={question} data-done={index < number || undefined} />
        ))}
      </div>
      <h1>{title}</h1>
      <p className="lead">{help}</p>
      <Fields view={view} answers={answers} onChange={onChange} />
      <Move view={view} answers={answers} />
    </form>
  );
}

function Fields({ view, answers, onChange }: Props) {
  const { department, secondMajor, grade, enrollment, received, appliedThisTerm } = answers;
  switch (view) {
    case 'major':
      return (
        <>
          <Choice
            legend="소속 학과"
            isTitled
            options={DEPARTMENTS}
            value={department}
            onChange={(value) => onChange({ department: value, secondMajor: null })}
          />
          {department && (
            <Choice
              legend="복수전공이 있나요?"
              options={[
                { value: null as Department | null, label: '없음' },
                ...DEPARTMENTS.filter(({ value }) => value !== 'other' && value !== department),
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
            legend="학년"
            isTitled
            columns={2}
            options={GRADES}
            value={grade}
            onChange={(value) => onChange({ grade: value })}
          />
          <Choice
            legend="지금 재학 중인가요?"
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
            <legend>이수 인정이나 장학금을 받은 단계</legend>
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
            legend="이번 학기에 이미 신청한 장학금"
            columns={3}
            options={[
              { value: null, label: '없음' },
              { value: 'intermediate' as const, label: '중급형' },
              { value: 'advanced' as const, label: '고급형' },
            ]}
            value={appliedThisTerm}
            onChange={(value) => onChange({ appliedThisTerm: value })}
          />
        </>
      );
  }
}

/** 답하지 않으면 넘어갈 수 없는 질문은 단추에 그 까닭을 적는다. */
function Move({ view, answers }: Pick<Props, 'view' | 'answers'>) {
  const count = pickedCourses(answers, courseData).length;
  // 고른 과목이 없으면 언제 들었는지는 묻지 않는다.
  const questions = QUESTIONS.filter((question) => question !== 'when' || count > 0);
  const index = questions.indexOf(view);
  const next = questions[index + 1] ?? 'result';
  const blocked =
    (view === 'major' && !answers.department && '학과를 골라 주세요') ||
    (view === 'year' && !answers.grade && '학년을 골라 주세요');
  return (
    <div className="move">
      <a className="text-button" href={`#${questions[index - 1] ?? 'start'}`}>
        <Icon name="back" />
        이전
      </a>
      {blocked ? (
        <button className="button" type="button" disabled>
          {blocked}
        </button>
      ) : (
        <a className="button" href={`#${next}`}>
          {nextLabel(view, answers)}
        </a>
      )}
    </div>
  );
}

function nextLabel(view: QuestionView, answers: Answers): string {
  const picked = pickedCourses(answers, courseData);
  switch (view) {
    case 'courses':
      return picked.length > 0 ? `${picked.length}과목 넣고 다음` : '들은 과목 없이 다음';
    case 'when':
      return picked.every(({ id }) => answers.picks[id] === 'old') ? '2026년 과목 없이 다음' : '다음';
    case 'history':
      return '결과 보기';
    default:
      return '다음';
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
