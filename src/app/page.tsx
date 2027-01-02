import { Guide } from '../components/Guide.tsx';
import { copy, fill } from '../lib/copy.ts';
import { checkedAt, sources } from '../lib/data.ts';
import { formatDate } from '../lib/format.ts';

export default function Page() {
  return (
    <Guide>
      <p>{fill(copy.footer.notice, { 날짜: formatDate(checkedAt) })}</p>
      <details>
        <summary>{fill(copy.footer.sources, { '문서 수': sources.length })}</summary>
        <ul>
          {sources.map((source) => (
            <li key={source.id}>
              <a href={source.url} target="_blank" rel="noreferrer">
                {source.title}
              </a>
              {source.postedAt && ` ${formatDate(source.postedAt)}`}
              {source.note && <p>{source.note}</p>}
            </li>
          ))}
        </ul>
        <p>{copy.footer.citation}</p>
      </details>
    </Guide>
  );
}
