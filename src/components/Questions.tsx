import { useId } from 'react';
import type { Answers } from '../lib/answers.ts';
import { courseData } from '../lib/data.ts';
import { LEVEL_NAMES } from '../lib/eligibility.ts';
import { ENROLLMENT_NAMES } from '../lib/summary.ts';
import type { Department, Enrollment, Level } from '../lib/types.ts';
import { QUESTIONS, type QuestionView } from '../lib/view.ts';
import { CoursePicker } from './CoursePicker.tsx';
import { Icon } from './icons.tsx';

interface Props {
  view: QuestionView;
  answers: Answers;
  onChange: (changes: Partial<Answers>) => void;
}

const COPY: Record<QuestionView, { title: string; help: string }> = {
  major: { title: '어느 학과인가요?', help: '학과마다 신청할 수 있는 트랙이 다릅니다.' },
  year: { title: '몇 학년인가요?', help: '마일스톤 장학금은 4학년 재학생만 신청할 수 있습니다.' },
  courses: {
    title: '들은 과목을 골라 주세요',
    help: '언제 들었는지만 누르면 됩니다. F를 받았거나 수강을 취소한 과목은 빼 주세요.',
  },
  history: {
    title: '이미 받은 것이 있나요?',
    help: '같은 단계의 장학금은 한 번만 받을 수 있습니다. 없으면 그대로 넘어가세요.',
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
      <h1>{COPY[view].title}</h1>
      <p className="lead">{COPY[view].help}</p>
      <Fields view={view} answers={answers} onChange={onChange} />
      <Move view={view} answers={answers} />
    </form>
  );
}

function Fields({ view, answers, onChange }: Props) {
  const { department, secondMajor, grade, enrollment, picks, received, appliedThisTerm } = answers;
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
      return (
        <CoursePicker
          departments={secondMajor ? [department!, secondMajor] : [department!]}
          picks={picks}
          onChange={(next) => onChange({ picks: next })}
        />
      );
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
  const index = QUESTIONS.indexOf(view);
  const next = QUESTIONS[index + 1] ?? 'result';
  const count = Object.keys(answers.picks).length;
  const blocked =
    (view === 'major' && !answers.department && '학과를 골라 주세요') ||
    (view === 'year' && !answers.grade && '학년을 골라 주세요');
  return (
    <div className="move">
      <a className="text-button" href={`#${QUESTIONS[index - 1] ?? 'start'}`}>
        <Icon name="back" />
        이전
      </a>
      {blocked ? (
        <button className="button" type="button" disabled>
          {blocked}
        </button>
      ) : (
        <a className="button" href={`#${next}`}>
          {view === 'history'
            ? '결과 보기'
            : view === 'courses'
              ? count > 0
                ? `${count}과목 넣고 다음`
                : '들은 과목 없이 다음'
              : '다음'}
        </a>
      )}
    </div>
  );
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
