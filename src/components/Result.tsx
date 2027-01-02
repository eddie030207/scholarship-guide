import { useMemo, useState } from 'react';
import { SAMPLE_DAY } from '../lib/answers.ts';
import { toCalendar } from '../lib/calendar.ts';
import { copy, fill } from '../lib/copy.ts';
import { courseName, documentOf, evidenceOf, programData, programOf } from '../lib/data.ts';
import { LEVEL_NAMES } from '../lib/eligibility.ts';
import { formatDay, formatPeriod } from '../lib/format.ts';
import { askIfApplied, closest, dueOf, hasApplied, type Recommendation } from '../lib/recommend.ts';
import type { Missing, Profile, Program, ProgramResult } from '../lib/types.ts';
import { Card } from './Card.tsx';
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
}

export function Result({ outcome, done, onToggle, onApplied }: Props) {
  const { profile, results, recommendation, today } = outcome;
  const resultOf = (programId: string) => results.find((result) => result.programId === programId)!;
  const chosen = recommendation && resultOf(recommendation.programId);
  const others = programData.programs.filter((program) => program.id !== recommendation?.programId);
  // 결과는 브라우저에서만 그리므로 화면 너비를 바로 읽어도 된다.
  const isWide = useMemo(() => matchMedia('(min-width: 960px)').matches, []);
  return (
    <div className="result" data-split={recommendation ? '' : undefined}>
      <div>
        <AppliedQuestion outcome={outcome} onApplied={onApplied} />
        {recommendation ? (
          <Plan recommendation={recommendation} result={chosen!} profile={profile} />
        ) : (
          <Nothing outcome={outcome} />
        )}
      </div>
      <div className="detail">
        {recommendation && recommendation.status !== 'pass' && (
          <section>
            <h2>{copy.why.first}</h2>
            <FindingList result={chosen!} hidePassed />
            <Contact id={chosen!.contactId} />
          </section>
        )}
        {recommendation && (
          <Todo
            recommendation={recommendation}
            profile={profile}
            today={today}
            done={done}
            onToggle={onToggle}
            onApplied={onApplied}
          />
        )}
        <section>
          <h2>{recommendation ? copy.others.title : copy.others.all}</h2>
          {recommendation && recommendation.alsoConsider.length > 0 && <p className="quiet">{copy.others.both}</p>}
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
            <details className="why" open={isWide}>
              <summary>
                <h2>{copy.why.title}</h2>
                <span>{fill(copy.why.count, { '근거 수': countEvidence(chosen) })}</span>
                <Icon name="down" />
              </summary>
              <FindingList result={chosen} />
              <Contact id={chosen.contactId} />
            </details>
          </section>
        )}
        <a className="ask-entry" href="#ask">
          <span>
            <strong>{copy.ask.entry}</strong>
            {copy.ask.entryHelp}
          </span>
          <Icon name="next" />
        </a>
      </div>
    </div>
  );
}

const countEvidence = (result: ProgramResult) =>
  result.findings.reduce(
    (total, { ruleId }) => total + evidenceOf(ruleId, programOf(result.programId).level).length,
    0,
  );

interface PlanProps {
  recommendation: Recommendation;
  result: ProgramResult;
  profile: Profile;
}

/** 먼저 할 일 하나를 제목으로, 그 장학금을 카드로 보여 준다. */
function Plan({ recommendation, result, profile }: PlanProps) {
  const program = programOf(recommendation.programId);
  const { steps, status, ended } = recommendation;
  const [first] = steps;
  const step = stepOf(program, first.stepId);
  const isOpen = first.startsOn === null;
  const isApplied = hasApplied(program, profile);
  const state = isApplied ? 'applied' : status === 'pass' ? 'pass' : 'check';
  const [cannotSave, setCannotSave] = useState(false);
  return (
    <>
      <h1>{fill(copy.result[ended && state === 'pass' ? 'met' : state], { 장학금: program.shortName })}</h1>
      {ended && <p className="lead">{fill(copy.result.ended, { 날짜: formatDay(first.due) })}</p>}
      <Card program={program} steps={steps} status={state} path={result.best} />
      <div className="actions">
        {ended ? (
          <a className="button" data-kind="soft" href={`/?day=${SAMPLE_DAY}#result`}>
            <Icon name="calendar" />
            {copy.result.pinned}
          </a>
        ) : (
          <>
            {isOpen && (
              <a className="button" href={step.places[0].url} target="_blank" rel="noreferrer">
                {fill(copy.result.go, { 단계: first.name })}
              </a>
            )}
            <button
              className="button"
              data-kind={isOpen ? 'soft' : undefined}
              type="button"
              onClick={() =>
                IN_APP.test(navigator.userAgent) ? setCannotSave(true) : saveCalendar(program, recommendation)
              }
            >
              <Icon name="calendar" />
              {copy.result.calendar}
            </button>
          </>
        )}
      </div>
      {cannotSave && (
        <p className="warning" role="status">
          <Icon name="alert" />
          {copy.result.inApp}
        </p>
      )}
      <p className="quiet">{program.amount.how}</p>
      {first.late && !ended && (
        <p className="warning">
          <Icon name="alert" />
          {step.lateNote ?? copy.result.late}
        </p>
      )}
    </>
  );
}

/** 신청해 놓고 표시하지 않은 학생에게 할 일이 없다고 말하지 않도록 먼저 물어본다. */
function AppliedQuestion({ outcome, onApplied }: Pick<Props, 'outcome' | 'onApplied'>) {
  const { profile, results, today } = outcome;
  const waiting = askIfApplied(results, programData, profile, today);
  if (waiting.length === 0) return null;
  const [{ program, next }] = waiting;
  return (
    <section className="applied-question">
      <h2>{copy.askApplied.title}</h2>
      <p>
        {fill(copy.askApplied.help, {
          날짜: formatDay(dueOf(program.steps[0], today)),
          기간: formatPeriod(next.startsOn, next.due),
        })}
      </p>
      <div className="actions">
        {waiting.map(({ program: { id, level } }) => (
          <button
            key={id}
            className="button"
            type="button"
            onClick={() => onApplied(level as Profile['appliedThisTerm'])}
          >
            {fill(copy.askApplied.yes, { 단계: LEVEL_NAMES[level!] })}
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
        <h1>{fill(copy.result.finished, { 장학금: applied.shortName })}</h1>
        <p className="lead">
          {fill(copy.result.finishedHelp, { 단계: last.name, 날짜: formatDay(dueOf(last, today)) })}
        </p>
      </>
    );
  }
  const near = closest(results);
  return (
    <>
      <h1>{copy.result.nothing}</h1>
      {near && (
        <>
          <p className="lead">{fill(copy.result.near, { 장학금: programOf(near.programId).shortName })}</p>
          <Needed missing={near.best!.missing} />
        </>
      )}
    </>
  );
}

/** 무엇을 더 들으면 되는지 과목 이름으로 알려 준다. */
function Needed({ missing }: { missing: Missing[] }) {
  return (
    <section className="needed">
      <h2>{fill(copy.needed.title, { '모자란 수': missing.reduce((total, { count }) => total + count, 0) })}</h2>
      <ul>
        {missing.map(({ slot, count, must, needsPbl, options }) => {
          // 꼭 들어야 하는 과목만으로 자리가 차면 다른 과목은 고를 수 없다.
          const isFixed = must.length >= count;
          const names = (isFixed ? must : options).map(courseName);
          return (
            <li key={slot}>
              <strong>
                {names.length > count
                  ? fill(copy.needed.pick, { '과목 목록': names.join(', '), '모자란 수': count })
                  : names.join(', ')}
              </strong>
              {must.length > 0 && !isFixed && (
                <small>{fill(copy.needed.must, { '과목 목록': must.map(courseName).join(', ') })}</small>
              )}
              {needsPbl && <small>{copy.needed.pbl}</small>}
              {slot.endsWith('Immersion') && <small>{copy.needed.immersion}</small>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

interface TodoProps extends Omit<Props, 'outcome'> {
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
        {copy.todo.title}{' '}
        <small aria-live="polite">
          {count === documents.length
            ? copy.todo.all
            : fill(count === 0 ? copy.todo.count : copy.todo.progress, { 전체: documents.length, '한 일': count })}
        </small>
      </h2>
      {applied && (
        <p className="quiet">
          {copy.todo.marked}{' '}
          <button className="link" type="button" onClick={() => onApplied(null)}>
            {copy.todo.undo}
          </button>
        </p>
      )}
      {steps.map((step) => (
        <StepGroup key={step.id} step={step} today={today} done={done} onToggle={onToggle}>
          {level && !applied && !recommendation.ended && step.id === 'apply' && (
            <button className="button" data-kind="soft" type="button" onClick={() => onApplied(level)}>
              <Icon name="check" />
              {copy.todo.mark}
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

function saveCalendar(program: Program, { steps }: Recommendation) {
  const entries = steps.map((step) => {
    const { documentIds, places } = stepOf(program, step.stepId);
    return {
      id: `${program.id}-${step.stepId}`,
      title: fill(copy.calendar.title, { 장학금: program.shortName, 단계: step.name }),
      due: step.due,
      description: fill(copy.calendar.description, {
        '서류 목록': documentIds.map((id) => documentOf(id).name).join(', '),
      }),
      url: places[0].url,
    };
  });
  const url = URL.createObjectURL(new Blob([toCalendar(entries, new Date())], { type: 'text/calendar' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `${copy.calendar.file}.ics`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
