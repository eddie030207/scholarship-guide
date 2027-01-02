import { copy, fill } from '../lib/copy.ts';
import { formatLeft, formatPeriod, formatRange } from '../lib/format.ts';
import type { PlannedStep } from '../lib/recommend.ts';
import type { Path, Program } from '../lib/types.ts';
import { Icon } from './icons.tsx';

interface Props {
  program: Program;
  steps: PlannedStep[];
  status?: 'pass' | 'check' | 'applied';
  /** 이 장학금에 낼 과목이다. 2026년 과목이 몇 개인지 카드 아래에 보여 준다. */
  path?: Path | null;
}

/** 장학금 하나를 카드 한 장으로 보여 준다. */
export function Card({ program, steps, status, path }: Props) {
  return (
    <div className="card" data-program={program.id}>
      <p className="card-name">
        {program.shortName}
        {status && (
          <span className="stamp" data-status={status}>
            <Icon name={status === 'check' ? 'question' : 'check'} />
            {copy.card[status]}
          </span>
        )}
      </p>
      <Amount text={program.amount.text} />
      {steps.length > 0 && (
        <dl>
          {steps.map((step) => (
            <div key={step.stepId}>
              <dt>{step.startsOn ? step.name : fill(copy.card.due, { 단계: step.name })}</dt>
              <dd>
                {formatRange(step.startsOn, step.due)}
                <small>{describeLeft(step)}</small>
              </dd>
            </div>
          ))}
        </dl>
      )}
      {path && path.total > 1 && <Courses path={path} />}
    </div>
  );
}

/** 겹친 카드에서 뒤에 놓인 카드다. 이름과 금액만 보인다. */
export function CardEdge({ program, steps }: Pick<Props, 'program' | 'steps'>) {
  const amount = maxAmount(program.amount.text);
  const [first] = steps;
  return (
    <p className="card card-edge" data-program={program.id}>
      {program.shortName}
      <strong>
        {amount ? `${copy.card.max} ${amount}만 원` : first ? formatPeriod(null, first.due) : copy.card.noMoney}
      </strong>
    </p>
  );
}

function describeLeft({ startsOn, daysLeft }: PlannedStep): string {
  if (startsOn) return copy.card.later;
  if (daysLeft < 0) return copy.card.ended;
  return daysLeft === 0 ? copy.card.today : fill(copy.card.daysLeft, { '남은 날': formatLeft(daysLeft) });
}

/** 등급마다 금액이 다르면 가장 큰 금액만 크게 쓴다. */
const maxAmount = (text: string) => /(\d+)만 원/.exec(text)?.[1];

function Amount({ text }: { text: string }) {
  const amount = maxAmount(text);
  return (
    <p className="amount">
      {amount ? (
        <>
          {copy.card.max}{' '}
          <strong>
            {amount}
            <span>만 원</span>
          </strong>
        </>
      ) : (
        <strong data-words="">{copy.card.noMoney}</strong>
      )}
    </p>
  );
}

function Courses({ path: { total, recent } }: { path: Path }) {
  return (
    <p className="card-courses">
      {fill(copy.card.courses, { 전체: total, 최근: recent })}
      <span aria-hidden="true">
        {Array.from({ length: total }, (_, index) => (
          <i key={index} data-on={index < recent || undefined} />
        ))}
      </span>
    </p>
  );
}
