import { useMemo, useState, type ReactNode } from 'react';
import { toCalendar } from '../lib/calendar.ts';
import { courseName, documentOf, evidenceOf, programData, programOf } from '../lib/data.ts';
import { buildWeeks } from '../lib/days.ts';
import { describeMissing, LEVEL_NAMES } from '../lib/eligibility.ts';
import { formatDay, formatDaysLeft, formatPeriod } from '../lib/format.ts';
import { askIfApplied, closest, dueOf, hasApplied, hasEnded, type Recommendation } from '../lib/recommend.ts';
import type { Profile, Program, ProgramResult } from '../lib/types.ts';
import { Calendar } from './Calendar.tsx';
import { Icon } from './icons.tsx';
import { Contact, FindingList, ProgramRow } from './ProgramRow.tsx';
import { StepGroup } from './StepGroup.tsx';

export interface Outcome {
  profile: Profile;
  results: ProgramResult[];
  recommendation: Recommendation | null;
  today: string;
}

interface Props {
  outcome: Outcome;
  done: string[];
  onToggle: (documentId: string) => void;
  onApplied: (level: Profile['appliedThisTerm']) => void;
  /** 휴대폰에서만 보이는 질문 입구다. 컴퓨터에서는 옆 판에 있다. */
  children: ReactNode;
}

export function Result({ outcome, done, onToggle, onApplied, children }: Props) {
  const { profile, results, recommendation, today } = outcome;
  const resultOf = (programId: string) => results.find((result) => result.programId === programId)!;
  const chosen = recommendation && resultOf(recommendation.programId);
  const others = programData.programs.filter((program) => program.id !== recommendation?.programId);
  // 결과는 브라우저에서만 그리므로 화면 너비를 바로 읽어도 된다.
  const isWide = useMemo(() => matchMedia('(min-width: 960px)').matches, []);
  return (
    <>
      <AppliedQuestion outcome={outcome} onApplied={onApplied} />
      {recommendation ? (
        <Plan recommendation={recommendation} profile={profile} today={today} />
      ) : (
        <Nothing outcome={outcome} />
      )}
      <div className="results" data-split={recommendation ? '' : undefined}>
        {recommendation && (
          <div>
            {recommendation.status !== 'pass' && (
              <section className="first">
                <h2>먼저 확인할 것</h2>
                <FindingList result={chosen!} hidePassed />
                <Contact id={chosen!.contactId} />
              </section>
            )}
            <Todo
              recommendation={recommendation}
              profile={profile}
              today={today}
              done={done}
              onToggle={onToggle}
              onApplied={onApplied}
            />
          </div>
        )}
        <div>
          <section>
            <h2>{recommendation ? '다른 장학금' : '장학금별 결과'}</h2>
            {recommendation && recommendation.alsoConsider.length > 0 && (
              <p className="quiet">
                장학금은 한 학기에 한 번만 신청할 수 있습니다. 공지에는 2년 연속 이수신청도 안 된다고 되어 있으니,
                중급형을 먼저 신청하면 다음에 고급형을 신청할 수 있는지 담당 팀에 확인하고 고르세요.
              </p>
            )}
            {others.map((program) => (
              <ProgramRow
                key={program.id}
                program={program}
                result={resultOf(program.id)}
                profile={profile}
                today={today}
                done={done}
                onToggle={onToggle}
              />
            ))}
          </section>
          {chosen && (
            <section>
              <details className="row" open={isWide}>
                <summary>
                  <h2>이렇게 판단한 까닭</h2>
                  <em>근거 {countEvidence(chosen)}개</em>
                  <Icon name="down" />
                </summary>
                <div className="row-body">
                  <FindingList result={chosen} />
                  <Contact id={chosen.contactId} />
                </div>
              </details>
            </section>
          )}
          {children}
        </div>
      </div>
    </>
  );
}

const countEvidence = (result: ProgramResult) =>
  result.findings.reduce(
    (total, { ruleId }) => total + evidenceOf(ruleId, programOf(result.programId).level).length,
    0,
  );

/** 먼저 할 일 하나를 제목으로, 그 일정을 달력으로 보여 준다. */
function Plan({ recommendation, profile, today }: { recommendation: Recommendation; profile: Profile; today: string }) {
  const program = programOf(recommendation.programId);
  const { steps } = recommendation;
  const [first] = steps;
  const place = placeOf(program, first.stepId);
  const isOpen = first.startsOn === null;
  const [cannotSave, setCannotSave] = useState(false);
  return (
    <>
      <h1>{describePlan(recommendation, program, profile)}</h1>
      <p className="lead">
        {program.amount.how ? (
          <>
            장학금은 <strong>{program.amount.text}</strong>이고, {program.amount.how}.
          </>
        ) : (
          '장학금은 없고 이수만 인정됩니다.'
        )}{' '}
        {isOpen
          ? formatDaysLeft(first.name, first.daysLeft)
          : `${first.name}은 ${formatPeriod(first.startsOn, first.due)}입니다.`}
      </p>
      <Calendar
        weeks={buildWeeks(today, steps)}
        label={steps.map((step) => `${step.name}은 ${formatPeriod(step.startsOn, step.due)}입니다.`).join(' ')}
      />
      {first.late && (
        <p className="warning">
          <Icon name="alert" />
          {stepOf(program, first.stepId).lateNote ??
            '안전한 마감은 지났습니다. 더 늦은 날짜를 적은 안내가 남아 있으니 오늘 바로 내고, 담당 팀에 받았는지 확인하세요.'}
        </p>
      )}
      <div className="actions">
        {isOpen && (
          <a className="button" href={place.url} target="_blank" rel="noreferrer">
            {first.name}하러 가기
            <Icon name="out" />
          </a>
        )}
        <button
          className={isOpen ? 'text-button' : 'button'}
          type="button"
          onClick={() => (IN_APP.test(navigator.userAgent) ? setCannotSave(true) : saveCalendar(program, recommendation))}
        >
          <Icon name="calendar" />
          마감을 내 달력에 넣기
        </button>
      </div>
      {cannotSave && (
        <p className="warning" role="status">
          <Icon name="alert" />
          카카오톡 같은 앱 안에서는 달력 파일을 받을 수 없습니다. 메뉴에서 다른 브라우저로 연 뒤 다시 눌러 주세요.
        </p>
      )}
    </>
  );
}

function describePlan({ status }: Recommendation, program: Program, profile: Profile): string {
  if (hasApplied(program, profile)) return `${program.shortName} 신청을 마쳤습니다`;
  if (status !== 'pass') return `${program.shortName}, 먼저 확인할 것이 있습니다`;
  // 이수 조건을 채운 것이지 장학금이 정해진 것은 아니다.
  return `${program.level ? `${LEVEL_NAMES[program.level]} 이수` : program.shortName} 조건을 채웠습니다`;
}

/** 신청해 놓고 표시하지 않은 학생에게 할 일이 없다고 말하지 않도록 먼저 물어본다. */
function AppliedQuestion({ outcome, onApplied }: Pick<Props, 'outcome' | 'onApplied'>) {
  const { profile, results, today } = outcome;
  const waiting = askIfApplied(results, programData, profile, today);
  if (waiting.length === 0) return null;
  const [{ program, next }] = waiting;
  return (
    <section className="applied-question">
      <h2>이번 학기 장학금을 이미 신청했나요?</h2>
      <p>
        신청은 {formatDay(dueOf(program.steps[0], today))}에 끝났습니다. 신청한 학생은{' '}
        {formatPeriod(next.startsOn, next.due)} 서류를 내야 합니다.
      </p>
      <div className="actions">
        {waiting.map(({ program: { id, level } }) => (
          <button
            key={id}
            className="button"
            type="button"
            onClick={() => onApplied(level as Profile['appliedThisTerm'])}
          >
            {LEVEL_NAMES[level!]}을 신청했습니다
          </button>
        ))}
      </div>
    </section>
  );
}

/** 지금 할 일이 없을 때는 그 까닭을 말한다. */
function Nothing({ outcome: { profile, results, today } }: Pick<Props, 'outcome'>) {
  const applied = programData.programs.find((program) => hasApplied(program, profile));
  if (applied) {
    const last = applied.steps.at(-1)!;
    return (
      <>
        <h1>{applied.shortName} 일정이 모두 끝났습니다</h1>
        <p className="lead">
          {last.name}은 {formatDay(dueOf(last, today))}까지였습니다. 결과는 담당 팀에 물어보세요.
        </p>
      </>
    );
  }
  const ended = programData.programs.find(
    (program) =>
      hasEnded(program, profile, today) &&
      results.some((result) => result.programId === program.id && result.status !== 'fail'),
  );
  if (ended) {
    return (
      <>
        <h1>지금 신청할 수 있는 장학금이 없습니다</h1>
        <p className="lead">
          <strong>{ended.shortName}</strong> 신청은 {formatDay(dueOf(ended.steps[0], today))}에 끝났습니다.
        </p>
      </>
    );
  }
  const near = closest(results);
  const missing = near?.best?.missing.map((item) => describeMissing(item, courseName)).join(', ');
  return (
    <>
      <h1>지금 신청할 수 있는 장학금이 없습니다</h1>
      {near && (
        <p className="lead">
          가장 가까운 것은 <strong>{programOf(near.programId).shortName}</strong>이고, 모자란 것은 {missing}
          입니다.
        </p>
      )}
    </>
  );
}

interface TodoProps extends Omit<Props, 'outcome' | 'children'> {
  recommendation: Recommendation;
  profile: Profile;
  today: string;
}

function Todo({ recommendation, profile, today, done, onToggle, onApplied }: TodoProps) {
  const program = programOf(recommendation.programId);
  const steps = recommendation.steps.map(({ stepId }) => stepOf(program, stepId));
  const documents = steps.flatMap((step) => step.documentIds);
  const count = documents.filter((id) => done.includes(id)).length;
  const applied = hasApplied(program, profile);
  // 신청한 뒤에 할 일이 더 있는 장학금만 신청했는지 묻는다.
  const level = program.steps.length > 1 && (program.level as Profile['appliedThisTerm']);
  return (
    <section>
      <h2>
        할 일{' '}
        <small aria-live="polite">
          {count === 0
            ? `${documents.length}개`
            : count === documents.length
              ? '모두 했습니다'
              : `${documents.length}개 중 ${count}개 했습니다`}
        </small>
      </h2>
      {applied && (
        <p className="quiet">
          신청을 마친 것으로 표시했습니다.{' '}
          <button className="link" type="button" onClick={() => onApplied(null)}>
            되돌리기
          </button>
        </p>
      )}
      {steps.map((step) => (
        <StepGroup key={step.id} step={step} today={today} done={done} onToggle={onToggle}>
          {level && !applied && step.id === 'apply' && (
            <button className="soft-button" type="button" onClick={() => onApplied(level)}>
              <Icon name="check" />
              신청을 마쳤습니다
            </button>
          )}
        </StepGroup>
      ))}
    </section>
  );
}

/** 이런 앱 안의 브라우저는 파일을 받지 못하고, 화면이 파일의 글자로 바뀌기도 한다. */
const IN_APP = /KAKAOTALK|NAVER\(inapp|Instagram|FBAN|FBAV|Line\//i;

const stepOf = (program: Program, stepId: string) => program.steps.find((step) => step.id === stepId)!;
const placeOf = (program: Program, stepId: string) => stepOf(program, stepId).places[0];

function saveCalendar(program: Program, { steps }: Recommendation) {
  const entries = steps.map((step) => {
    const { documentIds } = stepOf(program, step.stepId);
    return {
      id: `${program.id}-${step.stepId}`,
      title: `${program.name} ${step.name} 마감`,
      due: step.due,
      description: `준비할 것: ${documentIds.map((id) => documentOf(id).name).join(', ')}. 날짜가 바뀔 수 있으니 공지를 다시 확인하세요.`,
      url: placeOf(program, step.stepId).url,
    };
  });
  const url = URL.createObjectURL(new Blob([toCalendar(entries, new Date())], { type: 'text/calendar' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = '장학금-마감.ics';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
