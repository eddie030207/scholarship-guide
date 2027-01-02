import { useState } from 'react';
import { copy } from './copy.ts';
import { readLines, type Reply } from './lines.ts';
import { maskPersonal } from './mask.ts';

export type AskState =
  | { step: 'idle' }
  /** reading은 AI가 지금 읽고 있는 공지의 제목이다. 아직 찾는 중이면 비어 있다. */
  | { step: 'asking'; question: string; reading: string[] }
  | { step: 'done'; question: string; reply: Reply }
  | { step: 'failed'; question: string; message: string };

export const MAX_LENGTH = 300;
/** 읽고 있는 공지가 바로 사라지면 깜빡이는 것처럼 보이므로, 적어도 이만큼은 보여 준다. */
const MIN_READING = 1000;

/** 공식 피드백 게시판에 올라온 질문이다. 표현만 다듬었다. */
export const EXAMPLES = [copy.ask.example1, copy.ask.example2, copy.ask.example3, copy.ask.example4];

/** 어느 화면에서 물어도 답은 질문 화면에 나오도록 상태를 한곳에 둔다. */
export function useAsk() {
  const [state, setState] = useState<AskState>({ step: 'idle' });

  async function ask(text: string) {
    // 개인정보는 이 브라우저를 떠나기 전에 가린다.
    const question = maskPersonal(text.trim());
    const fail = (message: string) => setState({ step: 'failed', question, message });
    setState({ step: 'asking', question, reading: [] });
    try {
      const response = await fetch('/api/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question }),
      });
      if (!response.ok) return fail((await response.json()).message);
      let reply: Reply | null = null;
      let readUntil = 0;
      for await (const line of readLines(response.body!)) {
        if ('reading' in line) {
          setState({ step: 'asking', question, reading: line.reading });
          readUntil = Date.now() + MIN_READING;
        } else {
          reply = line.reply;
        }
      }
      await new Promise((resolve) => setTimeout(resolve, readUntil - Date.now()));
      if (reply) setState({ step: 'done', question, reply });
      else fail(copy.ask.failed);
    } catch {
      fail(copy.ask.failed);
    }
  }

  return { state, ask };
}
