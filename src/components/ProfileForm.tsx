import { useId } from 'react';
import type { Answers } from '../lib/answers.ts';
import { courseData } from '../lib/data.ts';
import { LEVEL_NAMES } from '../lib/eligibility.ts';
import type { Department, Enrollment, Level } from '../lib/types.ts';
import { CoursePicker } from './CoursePicker.tsx';

interface Props {
  answers: Answers;
  onChange: (changes: Partial<Answers>) => void;
}

const DEPARTMENTS = courseData.departments.map(({ id, name }) => ({ value: id, label: name }));
const GRADES = [1, 2, 3, 4].map((grade) => ({ value: grade, label: grade === 4 ? '4학년 이상' : `${grade}학년` }));
const ENROLLMENTS: { value: Enrollment; label: string }[] = [
  { value: 'enrolled', label: '재학' },
  { value: 'leave', label: '휴학' },
  { value: 'deferred', label: '졸업유예' },
  { value: 'graduated', label: '졸업' },
];
const LEVELS = Object.keys(LEVEL_NAMES) as Level[];

export function ProfileForm({ answers, onChange }: Props) {
  const { department, secondMajor, grade, enrollment, picks, received, appliedThisTerm } = answers;
  const secondMajors: { value: Department | null; label: string }[] = [
    { value: null, label: '없음' },
    ...DEPARTMENTS.filter(({ value }) => value !== 'other' && value !== department),
  ];

  return (
    <form className="form" onSubmit={(event) => event.preventDefault()}>
      <section>
        <h2>1. 학과</h2>
        <Choice
          legend="소속 학과"
          options={DEPARTMENTS}
          value={department}
          onChange={(value) => onChange({ department: value, secondMajor: null })}
        />
        <Choice
          legend="복수전공"
          options={secondMajors}
          value={secondMajor}
          onChange={(value) => onChange({ secondMajor: value })}
        />
      </section>

      <section>
        <h2>2. 학년과 재학 상태</h2>
        <Choice legend="학년" options={GRADES} value={grade} onChange={(value) => onChange({ grade: value })} />
        <Choice
          legend="재학 상태"
          options={ENROLLMENTS}
          value={enrollment}
          onChange={(value) => onChange({ enrollment: value })}
        />
      </section>

      <section>
        <h2>3. 들은 과목</h2>
        {department ? (
          <CoursePicker
            departments={secondMajor ? [department, secondMajor] : [department]}
            picks={picks}
            onChange={(next) => onChange({ picks: next })}
          />
        ) : (
          <p className="hint">학과를 고르면 부트캠프에서 인정하는 과목만 나옵니다.</p>
        )}
      </section>

      <section>
        <h2>4. 이미 받은 것</h2>
        <fieldset className="choice">
          <legend>이수 인정이나 장학금을 받은 단계</legend>
          <div className="choice-options">
            {LEVELS.map((level) => (
              <label key={level}>
                <input
                  type="checkbox"
                  checked={received.includes(level)}
                  onChange={(event) =>
                    onChange({
                      received: event.target.checked
                        ? [...received, level]
                        : received.filter((item) => item !== level),
                    })
                  }
                />
                <span>{LEVEL_NAMES[level]}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <Choice
          legend="이번 학기에 이미 신청한 장학금"
          options={[
            { value: null, label: '없음' },
            { value: 'intermediate' as const, label: '중급형' },
            { value: 'advanced' as const, label: '고급형' },
          ]}
          value={appliedThisTerm}
          onChange={(value) => onChange({ appliedThisTerm: value })}
        />
      </section>
    </form>
  );
}

interface ChoiceProps<T> {
  legend: string;
  options: { value: T; label: string }[];
  value: T | null;
  onChange: (value: T) => void;
}

/** 하나만 고르는 단추 묶음이다. 겉모양만 단추이고 실제로는 라디오라서 화살표 키로 움직인다. */
function Choice<T extends string | number | null>({ legend, options, value, onChange }: ChoiceProps<T>) {
  const name = useId();
  return (
    <fieldset className="choice">
      <legend>{legend}</legend>
      <div className="choice-options">
        {options.map((option) => (
          <label key={String(option.value)}>
            <input
              type="radio"
              name={name}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
            />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
