import { Ask } from '../components/Ask.tsx';
import { Guide } from '../components/Guide.tsx';
import { ArrowMark } from '../components/icons.tsx';
import { checkedAt, sources } from '../lib/data.ts';
import { formatDate } from '../lib/format.ts';

export default function Page() {
  return (
    <>
      <header className="top">
        <p className="brand">
          <ArrowMark />
          장학금 길잡이
        </p>
        <p className="checked">규칙 확인일 {formatDate(checkedAt)}</p>
      </header>

      <main>
        <section className="intro">
          <h1>부트캠프 장학금, 나는 받을 수 있을까?</h1>
          <p>
            학과와 들은 과목을 고르면 자격, 서류, 마감을 근거 공지와 함께 보여 줍니다. 로그인하지 않고,
            고른 조건은 이 브라우저 밖으로 나가지 않습니다.
          </p>
        </section>
        <Guide />
        <Ask />
      </main>

      <footer className="bottom">
        <p>
          부산대 학생이 만든 비공식 안내입니다. 여기 나온 결과는 예비 안내이고, 최종 판단은 부산대
          AI융합교육원이 합니다.
        </p>
        <p>
          공지는 수정 표시 없이 바뀌기도 합니다. 신청하기 전에 원문을 다시 확인하세요.
        </p>
        <details>
          <summary>근거로 쓴 문서 {sources.length}개</summary>
          <ul className="source-list">
            {sources.map((source) => (
              <li key={source.id}>
                <a href={source.url} target="_blank" rel="noreferrer">
                  {source.title}
                </a>
                {source.postedAt && <span> {formatDate(source.postedAt)}</span>}
                {source.note && <p>{source.note}</p>}
              </li>
            ))}
          </ul>
          <p>
            과목표와 이수모델은 교육부와 한국산업기술진흥원이 지원하는 &lsquo;첨단산업 인재양성
            부트캠프&rsquo;의 결과물을 인용했습니다.
          </p>
        </details>
      </footer>
    </>
  );
}
