import { copy } from '../lib/copy.ts';
import { conflictOf, sourceOf } from '../lib/data.ts';
import { formatDate } from '../lib/format.ts';
import type { Evidence } from '../lib/types.ts';
import { Icon } from './icons.tsx';

/** 판정마다 근거 문장과 원문 링크를 붙인다. */
export function EvidenceList({ evidence }: { evidence: Evidence[] }) {
  if (evidence.length === 0) return null;
  return (
    <details className="evidence">
      <summary>
        {copy.why.evidence}
        <Icon name="down" />
      </summary>
      <ul>
        {evidence.map(({ sourceId, quote }) => (
          <li key={sourceId + quote}>
            <blockquote>{quote}</blockquote>
            <SourceLink id={sourceId} />
          </li>
        ))}
      </ul>
    </details>
  );
}

/** 안내가 서로 다르면 섞지 않고 양쪽을 그대로 보여 준다. */
export function ConflictBox({ id, open = false }: { id: string; open?: boolean }) {
  const conflict = conflictOf(id);
  return (
    <details className="conflict" open={open}>
      <summary>
        <Icon name="alert" />
        <strong>{conflict.title}</strong>
        <Icon name="down" />
      </summary>
      <ul>
        {conflict.sides.map((side) => (
          <li key={side.sourceId}>
            <strong>{side.says}</strong>
            <SourceLink id={side.sourceId} />
          </li>
        ))}
      </ul>
      <p>{conflict.advice}</p>
    </details>
  );
}

export function SourceLink({ id }: { id: string }) {
  const source = sourceOf(id);
  return (
    <cite>
      <a href={source.url} target="_blank" rel="noreferrer">
        {source.title}
      </a>
      {source.postedAt && ` ${formatDate(source.postedAt)}`}
    </cite>
  );
}
