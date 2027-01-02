import type { ReactNode } from 'react';
import type { SummaryLine } from '../lib/summary.ts';
import type { View } from '../lib/view.ts';
import { Logo } from './icons.tsx';

interface Props {
  lines: SummaryLine[];
  view: View;
  isReady: boolean;
  children: ReactNode;
}

/** 넓은 화면의 왼쪽 판이다. 고른 조건이 늘 보이고, 누르면 그 질문으로 간다. */
export function Panel({ lines, view, isReady, children }: Props) {
  // 앞 질문에 답해야 다음 질문을 열 수 있다.
  const firstOpen = lines.findIndex((line) => line.value === null);
  return (
    <aside className="panel" aria-label="내 조건과 질문">
      <a className="brand" href="#start">
        <Logo />
        장학금 길잡이
      </a>
      <nav aria-label="내 조건">
        {lines.map(({ question, title, value }, index) => {
          // 들은 과목 줄에는 언제 들었는지도 함께 적혀 있다.
          const isCurrent = view === question || (view === 'when' && question === 'courses');
          const content = (
            <>
              <small>{title}</small>
              <strong>{value ?? '아직 고르지 않음'}</strong>
            </>
          );
          return value !== null || index === firstOpen ? (
            <a key={question} href={`#${question}`} aria-current={isCurrent ? 'step' : undefined}>
              {content}
            </a>
          ) : (
            <span key={question}>{content}</span>
          );
        })}
      </nav>
      {isReady && view !== 'result' && (
        <a className="button" href="#result">
          결과 보기
        </a>
      )}
      <div className="panel-ask">{children}</div>
    </aside>
  );
}
