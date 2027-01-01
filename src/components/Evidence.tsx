import { conflictOf, sourceOf } from '../lib/data.ts';
import { formatDate } from '../lib/format.ts';
import type { Evidence } from '../lib/types.ts';

/** 판정마다 근거 문장과 원문 링크를 붙인다. */
export function EvidenceList({ evidence }: { evidence: Evidence[] }) {
  if (evidence.length === 0) return null;
  return (
    <details className="evidence">
      <summary>근거 보기</summary>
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
export function ConflictBox({ id }: { id: string }) {
  const conflict = conflictOf(id);
  return (
    <div className="conflict">
      <p>
        <strong>{conflict.title}</strong>
      </p>
      <ul>
        {conflict.sides.map((side) => (
          <li key={side.sourceId}>
            {side.says} <SourceLink id={side.sourceId} />
          </li>
        ))}
      </ul>
      <p>{conflict.advice}</p>
    </div>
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
