import { contactOf, courseName, evidenceOf, modelName, programData, programOf, trackOf } from '../lib/data.ts';
import { describeMissing, SLOT_NAMES, viewSteps } from '../lib/eligibility.ts';
import { formatDay, formatPeriod } from '../lib/format.ts';
import { dueOf, hasEnded, startOf } from '../lib/recommend.ts';
import type { Finding, Level, Path, Profile, Program, ProgramResult, Status, StepView } from '../lib/types.ts';
import { ConflictBox, EvidenceList } from './Evidence.tsx';
import { Icon, StatusIcon } from './icons.tsx';
import { StepGroup } from './StepGroup.tsx';

interface Props {
  program: Program;
  result: ProgramResult;
  profile: Profile;
  today: string;
  done: string[];
  onToggle: (documentId: string) => void;
}

const STATUS_NAMES: Record<Status, string> = { pass: '충족', check: '확인 필요', fail: '미달' };
const STEP_STATES: Record<StepView['state'], string> = {
  open: '진행 중',
  upcoming: '시작 전',
  closed: '끝남',
  mixed: '안내마다 다름',
};

/** 먼저 할 일로 고르지 않은 장학금은 결과만 한 줄로 보여 주고, 누르면 까닭과 일정을 펼친다. */
export function ProgramRow({ program, result, profile, today, done, onToggle }: Props) {
  const failed = result.status === 'fail';
  const ended = hasEnded(program, profile, today);
  const steps = viewSteps(program, today);
  return (
    <details className="row">
      <summary>
        <span>
          <strong>{program.shortName}</strong>
          <small>{program.amount.text}</small>
        </span>
        <span className="chip" data-status={ended ? 'fail' : result.status}>
          {ended && !failed ? '신청 끝남' : describeStatus(result)}
        </span>
        <Icon name="down" />
      </summary>
      <div className="row-body">
        {ended && !failed && <p>이번 신청은 {formatDay(dueOf(program.steps[0], today))}에 끝났습니다.</p>}
        <p className="quiet">{program.amount.note}</p>
        <FindingList result={result} />
        {failed || ended ? (
          <ul className="periods">
            {steps.map(({ step, state }) => (
              <li key={step.id}>
                <strong>{step.name}</strong> {formatPeriod(startOf(step, today), dueOf(step, today))}
                <small>{STEP_STATES[state]}</small>
              </li>
            ))}
          </ul>
        ) : (
          steps
            .filter(({ state }) => state !== 'closed')
            .map(({ step }) => (
              <StepGroup key={step.id} step={step} today={today} done={done} onToggle={onToggle} />
            ))
        )}
        {program.conflictIds.map((id) => (
          <ConflictBox key={id} id={id} />
        ))}
        <Contact id={result.contactId} />
      </div>
    </details>
  );
}

/** 안 되는 까닭을 짧게 적는다. 여럿이면 과목을 더 들어도 풀리지 않는 까닭이 뒤에 있으므로 마지막 것을 쓴다. */
function describeStatus({ status, findings, best }: ProgramResult): string {
  const reason = findings.findLast((finding) => finding.status === 'fail');
  if (!reason) return STATUS_NAMES[status];
  if (reason.ruleId !== 'model') return programData.rules[reason.ruleId].short ?? STATUS_NAMES.fail;
  return `${best!.missing.reduce((total, missing) => total + missing.count, 0)}과목 부족`;
}

export function FindingList({ result, hidePassed = false }: { result: ProgramResult; hidePassed?: boolean }) {
  const findings = result.findings.filter((finding) => !hidePassed || finding.status !== 'pass');
  const { level } = programOf(result.programId);
  return (
    <>
      <ul className="findings">
        {findings.map((finding) => (
          <FindingItem
            key={`${finding.ruleId}-${finding.message}`}
            finding={finding}
            path={result.best}
            level={level}
          />
        ))}
      </ul>
      {!hidePassed && result.best && result.best.missing.length > 0 && <OtherPaths paths={result.alternatives} />}
    </>
  );
}

function FindingItem({ finding, path, level }: { finding: Finding; path: Path | null; level: Level | null }) {
  const rule = programData.rules[finding.ruleId];
  const missing = finding.ruleId === 'model' ? (path?.missing ?? []) : [];
  return (
    <li>
      <StatusIcon status={finding.status} />
      <div>
        <p>
          <span className="visually-hidden">{STATUS_NAMES[finding.status]}: </span>
          {finding.message}
        </p>
        {missing.map(({ slot, options }) => (
          <p key={slot} className="quiet">
            {SLOT_NAMES[slot]}으로 인정되는 과목은 {options.map(courseName).join(', ')}입니다.
          </p>
        ))}
        {finding.conflictId && <ConflictBox id={finding.conflictId} />}
        {rule.noSource && !finding.conflictId && (
          <p className="quiet">공지에 답이 없는 항목이라 담당 팀에 물어봐야 합니다.</p>
        )}
        <EvidenceList evidence={evidenceOf(finding.ruleId, level)} />
      </div>
    </li>
  );
}

/** 과목이 모자랄 때, 가장 가까운 길 말고 다른 트랙이나 모델로 가는 길을 보여 준다. */
function OtherPaths({ paths }: { paths: Path[] }) {
  const open = paths.filter((path) => path.missing.length > 0);
  if (open.length === 0) return null;
  return (
    <details className="evidence">
      <summary>
        다른 길 {open.length}개 보기
        <Icon name="down" />
      </summary>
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

export function Contact({ id }: { id: string }) {
  const contact = contactOf(id);
  return (
    <p className="contact">
      물어볼 곳은 {contact.name}입니다. 전화 <a href={`tel:${contact.phone}`}>{contact.phone}</a>, 메일{' '}
      <a href={`mailto:${contact.email}`}>{contact.email}</a>
    </p>
  );
}
