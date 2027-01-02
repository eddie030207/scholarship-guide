import { useState } from 'react';
import { copy } from './copy.ts';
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
export const EXAMPLES = [copy.ask.example1, copy.ask.example2, copy.ask.example3, copy.ask.example4];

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
      setState({ step: 'failed', message: copy.ask.failed });
    }
  }

  return { state, ask };
}
