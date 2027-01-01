import { toCalendar } from '../lib/calendar.ts';
import { documentOf, programData, programOf } from '../lib/data.ts';
import { LEVEL_NAMES } from '../lib/eligibility.ts';
import { formatPeriod } from '../lib/format.ts';
import { closest, type PlannedStep, type Recommendation } from '../lib/recommend.ts';
import type { Profile, ProgramResult } from '../lib/types.ts';
import { RoadArrow } from './icons.tsx';
import { ProgramCard } from './ProgramCard.tsx';

interface Outcome {
  profile: Profile;
  results: ProgramResult[];
  recommendation: Recommendation | null;
  today: string;
}

export const daysLabel = (days: number) => (days === 0 ? '오늘까지' : `${days}일 남음`);

export function Results({ outcome }: { outcome: Outcome | null }) {
  return (
    <section id="result" className="results" aria-label="결과">
      <div aria-live="polite">
        <Sign outcome={outcome} />
      </div>
      {outcome && (
        <>
          <h2>장학금별 결과</h2>
          {programData.programs.map((program) => (
            <ProgramCard
              key={program.id}
              program={program}
              result={outcome.results.find((result) => result.programId === program.id)!}
              profile={outcome.profile}
              today={outcome.today}
            />
          ))}
        </>
      )}
    </section>
  );
}

/** 먼저 할 일을 도로 표지판처럼 보여 준다. 목적지는 할 일이고 거리는 남은 날짜다. */
function Sign({ outcome }: { outcome: Outcome | null }) {
  if (!outcome) {
    return (
      <div className="sign">
        <div className="sign-inner">
          <p className="sign-title">학과와 학년을 먼저 골라 주세요</p>
          <p>고르는 즉시 이 자리에 먼저 할 일과 남은 날짜가 나옵니다.</p>
        </div>
      </div>
    );
  }

  const { recommendation, results } = outcome;
  if (!recommendation) {
    const near = closest(results);
    const level = near && programOf(near.programId).level;
    return (
      <div className="sign">
        <div className="sign-inner">
          <p className="sign-title">지금 신청할 수 있는 것이 없습니다</p>
          {near && level && (
            <p>
              가장 가까운 단계는 {LEVEL_NAMES[level]}입니다.{' '}
              {near.findings.find((finding) => finding.ruleId === 'model')?.message}
            </p>
          )}
        </div>
      </div>
    );
  }

  const program = programOf(recommendation.programId);
  const others = recommendation.alsoConsider.map((id) => LEVEL_NAMES[programOf(id).level!]);
  const [first] = recommendation.steps;
  return (
    <>
      <div className="sign">
        <div className="sign-inner">
          <p className="sign-label">먼저 할 일</p>
          <p className="sign-title">{program.name}</p>
          <ol>
            {recommendation.steps.map((step) => (
              <SignLine key={step.stepId} step={step} />
            ))}
          </ol>
          <div className="sign-actions">
            <a href={placeOf(program.id, first.stepId).url} target="_blank" rel="noreferrer">
              {first.name}하는 곳 열기
            </a>
            <button type="button" onClick={() => saveCalendar(recommendation)}>
              마감을 내 달력에 넣기
            </button>
          </div>
        </div>
      </div>
      {recommendation.status === 'check' && (
        <p className="sign-note">신청하기 전에 확인할 것이 있습니다. 아래에서 노란 항목을 먼저 보세요.</p>
      )}
      {recommendation.steps.some((step) => step.late) && (
        <p className="sign-note">
          안전한 마감은 지났습니다. 더 늦은 날짜를 적은 안내가 남아 있으니 오늘 바로 내고, 담당 팀에
          받았는지 확인하세요.
        </p>
      )}
      {others.length > 0 && (
        <p className="sign-note">
          {others.join(', ')}도 함께 따져 보세요. 장학금은 한 학기에 한 번만 신청할 수 있습니다.
        </p>
      )}
    </>
  );
}

function SignLine({ step }: { step: PlannedStep }) {
  return (
    <li>
      <RoadArrow later={step.startsOn !== null} />
      <span>
        <strong>{step.name}</strong>
        <small>{formatPeriod(step.startsOn, step.due)}</small>
      </span>
      <span className="sign-days">
        {step.daysLeft === 0 ? (
          '오늘'
        ) : (
          <>
            {step.daysLeft}
            <small>일</small>
          </>
        )}
      </span>
    </li>
  );
}

const stepOf = (programId: string, stepId: string) =>
  programOf(programId).steps.find((step) => step.id === stepId)!;
const placeOf = (programId: string, stepId: string) => stepOf(programId, stepId).places[0];

function saveCalendar({ programId, steps }: Recommendation) {
  const entries = steps.map((step) => {
    const documents = stepOf(programId, step.stepId).documentIds.map((id) => documentOf(id).name);
    return {
      id: `${programId}-${step.stepId}`,
      title: `${programOf(programId).name} ${step.name} 마감`,
      due: step.due,
      description: `준비할 서류: ${documents.join(', ')}. 날짜가 바뀔 수 있으니 공지를 다시 확인하세요.`,
      url: placeOf(programId, step.stepId).url,
    };
  });
  const url = URL.createObjectURL(new Blob([toCalendar(entries, new Date())], { type: 'text/calendar' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = '장학금-마감.ics';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
