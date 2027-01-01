import { useState } from 'react';
import { maskPersonal } from './mask.ts';

export interface Reply {
  kind: 'answer' | 'passages' | 'none';
  text: string | null;
  passages: { id: string; title: string; text: string; sourceId: string | null; conflictId: string | null }[];
}

export type AskState =
  | { step: 'idle' }
  | { step: 'asking'; question: string }
  | { step: 'done'; question: string; reply: Reply }
  | { step: 'failed'; message: string };

export const MAX_LENGTH = 300;

/** 공식 피드백 게시판에 올라온 질문이다. 표현만 다듬었다. */
export const EXAMPLES = [
  '마일스톤은 4학년만 대상인가요?',
  '1,000점을 다 채워야 장학금을 받나요?',
  'TOPCIT도 기간 안에 쳐야 인정인가요?',
  '마일스톤 장학금 금액은 어떻게 되나요?',
];

/** 어느 화면에서 물어도 답은 질문 화면에 나오도록 상태를 한곳에 둔다. */
export function useAsk() {
  const [state, setState] = useState<AskState>({ step: 'idle' });

  async function ask(text: string) {
    // 개인정보는 이 브라우저를 떠나기 전에 가린다.
    const question = maskPersonal(text.trim());
    setState({ step: 'asking', question });
    try {
      const response = await fetch('/api/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question }),
      });
      const body = await response.json();
      setState(
        response.ok ? { step: 'done', question, reply: body } : { step: 'failed', message: body.message },
      );
    } catch {
      setState({ step: 'failed', message: '답을 가져오지 못했습니다. 잠시 뒤에 다시 물어봐 주세요.' });
    }
  }

  return { state, ask };
}
