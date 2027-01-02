import { programData } from '../lib/data.ts';
import { buildWeeks } from '../lib/days.ts';
import { formatDay, formatPeriod } from '../lib/format.ts';
import { termSchedule } from '../lib/recommend.ts';
import { Calendar } from './Calendar.tsx';

interface Props {
  today: string | null;
  hasAnswers: boolean;
  /** 예시를 보다가 돌아왔으면 예시 조건을 비우고 시작한다. */
  onBegin: () => void;
  onSample: () => void;
}

/** 첫 화면이다. 조건을 고르기 전에도 이번 주 일정은 바로 보인다. */
export function Start({ today, hasAnswers, onBegin, onSample }: Props) {
  return (
    <>
      <h1>내가 받을 수 있는 부트캠프 장학금을 찾아 드립니다</h1>
      <p className="lead">질문 5개에 답하면 자격과 서류, 마감을 근거 공지와 함께 보여 줍니다.</p>
      <section className="schedule" aria-labelledby="schedule-title">
        <h2 id="schedule-title">이번 주 일정</h2>
        {today ? <Schedule today={today} /> : <div className="calendar" />}
      </section>
      <div className="actions">
        {hasAnswers ? (
          <>
            <a className="button" href="#result">
              내 결과 보기
            </a>
            <a className="text-button" href="#major">
              조건 바꾸기
            </a>
          </>
        ) : (
          <>
            <a className="button" href="#major" onClick={onBegin}>
              내 조건 고르기
            </a>
            <button className="text-button" type="button" onClick={onSample}>
              예시 학생으로 먼저 보기
            </button>
          </>
        )}
      </div>
      <p className="promise">고른 조건은 이 브라우저에만 저장됩니다.</p>
    </>
  );
}

function Schedule({ today }: { today: string }) {
  const steps = termSchedule(programData, today);
  if (steps.length === 0) return <p className="quiet">이번 학기 신청은 모두 끝났습니다.</p>;
  const weeks = buildWeeks(
    today,
    steps.map((step) =>
      // 막대가 이번 주를 넘어가면 어디서 끝나는지 보이지 않으므로 날짜를 적는다.
      step.daysLeft >= 7 ? { ...step, name: `${step.name}, ${formatDay(step.due)}까지` } : step,
    ),
    1,
  );
  return (
    <Calendar
      weeks={weeks}
      label={steps.map((step) => `${step.name}은 ${formatPeriod(step.startsOn, step.due)}입니다.`).join(' ')}
    />
  );
}
