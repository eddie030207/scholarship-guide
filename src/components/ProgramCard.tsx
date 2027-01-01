import { contactOf, courseName, documentOf, modelName, programData, trackOf } from '../lib/data.ts';
import { describeMissing, viewSteps } from '../lib/eligibility.ts';
import { formatDay, formatPeriod } from '../lib/format.ts';
import { dueOf, hasEnded, startOf } from '../lib/recommend.ts';
import type {
  Finding,
  Path,
  Profile,
  Program,
  ProgramResult,
  Status,
  Step,
  StepView,
} from '../lib/types.ts';
import { ConflictBox, EvidenceList } from './Evidence.tsx';
import { StatusIcon } from './icons.tsx';

interface Props {
  program: Program;
  result: ProgramResult;
  profile: Profile;
  today: string;
}

const STATUS_NAMES: Record<Status, string> = { pass: '충족', check: '확인 필요', fail: '미달' };
const STEP_STATES: Record<StepView['state'], string> = {
  open: '진행 중',
  upcoming: '시작 전',
  closed: '끝남',
  mixed: '안내마다 다름',
};

export function ProgramCard({ program, result, profile, today }: Props) {
  const failed = result.status === 'fail';
  const ended = hasEnded(program, profile, today);
  const details = (
    <>
      <ul className="findings">
        {result.findings.map((finding) => (
          <FindingItem key={`${finding.ruleId}-${finding.message}`} finding={finding} path={result.best} />
        ))}
      </ul>
      {result.best && result.best.missing.length > 0 && <OtherPaths paths={result.alternatives} />}
      <Steps program={program} today={today} />
      <Contact result={result} />
    </>
  );
  // 지금 할 수 있는 일이 없는 장학금은 이유 한 줄만 보이고 나머지는 접어 둔다.
  const reason = failed
    ? result.findings.find((finding) => finding.status === 'fail')!.message
    : ended
      ? `이번 신청은 ${formatDay(dueOf(program.steps[0], today))}에 끝났습니다.`
      : null;

  return (
    <article className="program">
      <header>
        <h3>{program.name}</h3>
        <span className="chip" data-status={ended ? 'ended' : result.status}>
          {ended && !failed ? '신청 끝남' : STATUS_NAMES[result.status]}
        </span>
      </header>
      <p className="amount">
        <strong>{program.amount.text}</strong> {program.amount.note}
      </p>
      {reason ? (
        <>
          <p className="reason">{reason}</p>
          <details>
            <summary>조건과 일정 자세히 보기</summary>
            {details}
          </details>
        </>
      ) : (
        details
      )}
    </article>
  );
}

function FindingItem({ finding, path }: { finding: Finding; path: Path | null }) {
  const rule = programData.rules[finding.ruleId];
  const options = finding.ruleId === 'model' ? (path?.missing ?? []) : [];
  return (
    <li>
      <StatusIcon status={finding.status} />
      <div>
        <p>
          <span className="visually-hidden">{STATUS_NAMES[finding.status]}: </span>
          {finding.message}
        </p>
        {options.map((missing) => (
          <p key={missing.slot} className="hint">
            채울 수 있는 과목: {missing.options.map(courseName).join(', ')}
          </p>
        ))}
        {finding.conflictId && <ConflictBox id={finding.conflictId} />}
        {rule.noSource && !finding.conflictId && (
          <p className="hint">공지에 답이 없는 항목이라 담당 팀에 물어봐야 합니다.</p>
        )}
        <EvidenceList evidence={rule.evidence} />
      </div>
    </li>
  );
}

/** 과목이 모자랄 때, 가장 가까운 길 말고 다른 트랙이나 모델로 가는 길을 보여 준다. */
function OtherPaths({ paths }: { paths: Path[] }) {
  const open = paths.filter((path) => path.missing.length > 0);
  if (open.length === 0) return null;
  return (
    <details className="other-paths">
      <summary>다른 길 {open.length}개 보기</summary>
      <ul>
        {open.map((path) => (
          <li key={`${path.trackId}-${path.modelId}`}>
            {trackOf(path.trackId).name} {modelName(path.modelId)}:{' '}
            {path.missing.map((missing) => describeMissing(missing, courseName)).join(', ')}
          </li>
        ))}
      </ul>
    </details>
  );
}

function Steps({ program, today }: { program: Program; today: string }) {
  return (
    <section className="steps">
      <h4>일정과 서류</h4>
      <ol>
        {viewSteps(program, today).map(({ step, state }) => (
          <li key={step.id}>
            <p className="step-head">
              <strong>{step.name}</strong> {formatPeriod(startOf(step, today), dueOf(step, today))}
              <span className="step-state" data-state={state}>
                {STEP_STATES[state]}
              </span>
            </p>
            {state !== 'closed' && <StepDetails step={step} />}
          </li>
        ))}
      </ol>
      {program.conflictIds.map((id) => (
        <ConflictBox key={id} id={id} />
      ))}
    </section>
  );
}

function StepDetails({ step }: { step: Step }) {
  return (
    <>
      <ul className="documents">
        {step.documentIds.map(documentOf).map((document) => (
          <li key={document.id}>
            {document.url ? (
              <a href={document.url} target="_blank" rel="noreferrer">
                {document.name}
              </a>
            ) : (
              <strong>{document.name}</strong>
            )}
            <p>{document.how}</p>
            <EvidenceList evidence={document.evidence} />
          </li>
        ))}
      </ul>
      <p className="places">
        내는 곳:{' '}
        {step.places.map((place, index) => (
          <span key={place.url}>
            {index > 0 && ', '}
            <a href={place.url} target="_blank" rel="noreferrer">
              {place.name}
            </a>
          </span>
        ))}
      </p>
      {step.conflictId && <ConflictBox id={step.conflictId} />}
    </>
  );
}

function Contact({ result }: { result: ProgramResult }) {
  const contact = contactOf(result.contactId);
  return (
    <p className="contact">
      {contact.name} <a href={`tel:${contact.phone}`}>{contact.phone}</a>
    </p>
  );
}
