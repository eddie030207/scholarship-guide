import { useState, type FormEvent } from 'react';
import { programData } from '../lib/data.ts';
import { EXAMPLES, MAX_LENGTH, type AskState, type Reply } from '../lib/useAsk.ts';
import { ConflictBox, SourceLink } from './Evidence.tsx';
import { Icon } from './icons.tsx';

interface Props {
  state: AskState;
  onAsk: (question: string) => void;
}

export function Ask({ state, onAsk }: Props) {
  const [question, setQuestion] = useState('');
  const isAsking = state.step === 'asking';

  function submit(event: FormEvent) {
    event.preventDefault();
    if (question.trim().length < 2 || isAsking) return;
    onAsk(question);
    setQuestion('');
  }

  return (
    <>
      <h1>궁금한 것을 물어보세요</h1>
      <p className="lead">공지에서 근거를 찾아 답합니다.</p>
      <form className="ask-form" onSubmit={submit}>
        <label>
          <span className="visually-hidden">질문</span>
          <input
            type="text"
            value={question}
            maxLength={MAX_LENGTH}
            placeholder="휴학 중에도 받을 수 있나요?"
            onChange={(event) => setQuestion(event.target.value)}
          />
        </label>
        <button type="submit" disabled={question.trim().length < 2 || isAsking}>
          물어보기
        </button>
      </form>
      <p className="quiet">
        질문은 답을 만들기 위해 외부 AI 서비스로 보냅니다. 이름, 학번, 연락처는 쓰지 마세요.
      </p>
      <div aria-live="polite">
        {state.step === 'asking' && (
          <div className="reply">
            <h2>{state.question}</h2>
            <p className="searching">공지를 찾고 있습니다.</p>
          </div>
        )}
        {state.step === 'failed' && (
          <p className="warning">
            <Icon name="alert" />
            {state.message}
          </p>
        )}
        {state.step === 'done' && <ReplyView question={state.question} reply={state.reply} />}
      </div>
      <section className="examples">
        <h2>자주 나온 질문</h2>
        <p className="quiet">공식 피드백 게시판에 올라온 질문을 다듬었습니다.</p>
        <ExampleList isAsking={isAsking} onAsk={onAsk} />
      </section>
    </>
  );
}

export function ExampleList({ isAsking, onAsk, limit }: { isAsking: boolean; onAsk: Props['onAsk']; limit?: number }) {
  return (
    <ul className="example-list">
      {EXAMPLES.slice(0, limit).map((example) => (
        <li key={example}>
          <button type="button" disabled={isAsking} onClick={() => onAsk(example)}>
            {example}
          </button>
        </li>
      ))}
    </ul>
  );
}

function ReplyView({ question, reply }: { question: string; reply: Reply }) {
  const conflicts = reply.passages.filter((passage) => passage.sourceId === null);
  const sources = reply.passages.filter((passage) => passage.sourceId !== null);
  return (
    <article className="reply">
      <h2>{question}</h2>
      {reply.kind === 'answer' && (
        <>
          <p className="reply-text">{reply.text}</p>
          <p className="quiet">AI가 아래 공지를 읽고 쓴 답입니다. 틀릴 수 있으니 근거를 확인하세요.</p>
        </>
      )}
      {reply.kind === 'passages' && (
        <p className="reply-text">질문과 가장 가까운 공지입니다. 이번에는 AI 답 없이 원문만 보여 드립니다.</p>
      )}
      {reply.kind === 'none' && <NoAnswer />}
      {conflicts.map((passage) => (
        <ConflictBox key={passage.id} id={passage.conflictId!} open />
      ))}
      {sources.length > 0 && (
        <>
          <h3>{reply.kind === 'none' ? '질문과 가까운 공지' : '근거로 쓴 공지'}</h3>
          <ul className="passages">
            {sources.map((passage) => (
              <li key={passage.id}>
                <strong>{passage.title}</strong>
                <p>{passage.text}</p>
                <SourceLink id={passage.sourceId!} />
              </li>
            ))}
          </ul>
        </>
      )}
    </article>
  );
}

function NoAnswer() {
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
    </>
  );
}
