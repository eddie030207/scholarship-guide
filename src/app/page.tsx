import { Guide } from '../components/Guide.tsx';
import { checkedAt, sources } from '../lib/data.ts';
import { formatDate } from '../lib/format.ts';

export default function Page() {
  return (
    <Guide>
      <p>
        부산대 학생이 만든 비공식 안내입니다. 결과는 예비 안내이고, 최종 판단은 부산대 AI융합교육원이 합니다.
        공지는 수정 표시 없이 바뀌기도 하니 신청하기 전에 원문을 다시 확인하세요. 규칙은{' '}
        {formatDate(checkedAt)}에 마지막으로 확인했습니다.
      </p>
      <details>
        <summary>근거로 쓴 문서 {sources.length}개</summary>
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
        <p>
          과목표와 이수모델은 교육부와 한국산업기술진흥원이 지원하는 &lsquo;첨단산업 인재양성 부트캠프&rsquo;의
          결과물을 인용했습니다.
        </p>
      </details>
    </Guide>
  );
}
