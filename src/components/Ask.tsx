'use client';

import { useState, type FormEvent } from 'react';
import { programData } from '../lib/data.ts';
import { maskPersonal } from '../lib/mask.ts';
import { ConflictBox, SourceLink } from './Evidence.tsx';

interface Reply {
  kind: 'answer' | 'passages' | 'none';
  text: string | null;
  passages: { id: string; title: string; text: string; sourceId: string | null; conflictId: string | null }[];
}

type State =
  | { step: 'idle' }
  | { step: 'asking'; question: string }
  | { step: 'done'; question: string; reply: Reply }
  | { step: 'failed'; message: string };

const MAX_LENGTH = 300;
const EXAMPLES = [
  '마일스톤 장학금 금액은 어떻게 되나요?',
  '마일스톤은 4학년만 대상인가요?',
  'TOPCIT도 기간 안에 쳐야 인정인가요?',
  '1,000점을 다 채워야 장학금을 받나요?',
];

export function Ask() {
  const [question, setQuestion] = useState('');
  const [state, setState] = useState<State>({ step: 'idle' });

  async function ask(text: string) {
    // 개인정보는 이 브라우저를 떠나기 전에 가린다.
    const masked = maskPersonal(text.trim());
    setQuestion(masked);
    setState({ step: 'asking', question: masked });
    try {
      const response = await fetch('/api/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: masked }),
      });
      const body = await response.json();
      setState(
        response.ok
          ? { step: 'done', question: masked, reply: body }
          : { step: 'failed', message: body.message },
      );
    } catch {
      setState({ step: 'failed', message: '답을 가져오지 못했습니다. 잠시 뒤에 다시 물어봐 주세요.' });
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (question.trim().length >= 2 && state.step !== 'asking') void ask(question);
  }

  return (
    <section className="ask" aria-labelledby="ask-title">
      <h2 id="ask-title">궁금한 것을 물어보세요</h2>
      <p className="hint">
        공지에서 근거를 찾아 답합니다. 질문은 답을 만들기 위해 외부 AI 서비스로 보내니 이름, 학번,
        연락처는 쓰지 마세요.
      </p>
      <form onSubmit={submit}>
        <label>
          <span className="visually-hidden">질문</span>
          <input
            type="text"
            value={question}
            maxLength={MAX_LENGTH}
            placeholder="예: 휴학 중에도 받을 수 있나요?"
            onChange={(event) => setQuestion(event.target.value)}
          />
        </label>
        <button type="submit" disabled={question.trim().length < 2 || state.step === 'asking'}>
          물어보기
        </button>
      </form>
      <p className="hint">공식 피드백 게시판에 올라온 질문입니다(표현만 다듬었습니다).</p>
      <ul className="examples">
        {EXAMPLES.map((example) => (
          <li key={example}>
            <button type="button" disabled={state.step === 'asking'} onClick={() => void ask(example)}>
              {example}
            </button>
          </li>
        ))}
      </ul>
      <div aria-live="polite">
        {state.step === 'asking' && <p className="reply">공지를 찾고 있습니다.</p>}
        {state.step === 'failed' && <p className="reply">{state.message}</p>}
        {state.step === 'done' && <ReplyView question={state.question} reply={state.reply} />}
      </div>
    </section>
  );
}

function ReplyView({ question, reply }: { question: string; reply: Reply }) {
  return (
    <article className="reply">
      <h3>{question}</h3>
      {reply.kind === 'answer' && (
        <>
          {reply.passages.some((passage) => passage.conflictId) && (
            <p className="sign-note">안내마다 내용이 다른 질문입니다. 아래 노란 칸에서 양쪽을 꼭 확인하세요.</p>
          )}
          <p className="reply-text">{reply.text}</p>
          <p className="ai-label">AI가 아래 공지를 읽고 쓴 답입니다. 틀릴 수 있으니 근거를 확인하세요.</p>
        </>
      )}
      {reply.kind === 'passages' && (
        <p className="reply-text">질문과 가장 가까운 공지입니다. 이번에는 AI 답 없이 원문만 보여 드립니다.</p>
      )}
      {reply.kind === 'none' && <NoAnswer hasRelated={reply.passages.length > 0} />}
      {reply.passages.length > 0 && (
        <ul className="passages">
          {reply.passages.map((passage) =>
            passage.conflictId ? (
              <li key={passage.id}>
                <ConflictBox id={passage.conflictId} />
              </li>
            ) : (
              <li key={passage.id}>
                <strong>{passage.title}</strong>
                <p>{passage.text}</p>
                <SourceLink id={passage.sourceId!} />
              </li>
            ),
          )}
        </ul>
      )}
    </article>
  );
}

function NoAnswer({ hasRelated }: { hasRelated: boolean }) {
  return (
    <>
      <p className="reply-text">공지에서 답을 찾지 못했습니다. 담당 팀에 직접 물어보는 것이 정확합니다.</p>
      <ul className="contacts">
        {programData.contacts.map((contact) => (
          <li key={contact.id}>
            {contact.name} <a href={`tel:${contact.phone}`}>{contact.phone}</a>
          </li>
        ))}
      </ul>
      {hasRelated && <p className="hint">질문과 가까운 공지는 아래와 같습니다.</p>}
    </>
  );
}
