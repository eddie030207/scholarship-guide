import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { copy, fill } from '../lib/copy.ts';
import { programData } from '../lib/data.ts';
import type { Reply } from '../lib/lines.ts';
import { EXAMPLES, MAX_LENGTH, type AskState } from '../lib/useAsk.ts';
import { ConflictBox, SourceLink } from './Evidence.tsx';
import { Icon } from './icons.tsx';

interface Props {
  state: AskState;
  onAsk: (question: string) => void;
}

export function Ask({ state, onAsk }: Props) {
  const [question, setQuestion] = useState('');
  const isAsking = state.step === 'asking';
  const answer = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isAsking) return;
    // 긴 답 아래의 예시를 눌러도 기다리는 표시가 보이게 올린다.
    const isCalm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    answer.current?.scrollIntoView({ block: 'nearest', behavior: isCalm ? 'auto' : 'smooth' });
  }, [isAsking]);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (question.trim().length < 2 || isAsking) return;
    onAsk(question);
    setQuestion('');
  }

  return (
    <>
      <h1>{copy.ask.title}</h1>
      <p className="lead">{copy.ask.help}</p>
      <form className="ask-form" onSubmit={submit}>
        <label>
          <span className="visually-hidden">{copy.ask.label}</span>
          <input
            type="text"
            value={question}
            maxLength={MAX_LENGTH}
            placeholder={copy.ask.placeholder}
            onChange={(event) => setQuestion(event.target.value)}
          />
        </label>
        <button type="submit" disabled={question.trim().length < 2 || isAsking} aria-label={copy.ask.send}>
          <Icon name="send" />
        </button>
      </form>
      <p className="quiet">{copy.ask.privacy}</p>
      <div ref={answer} className="answer" aria-live="polite">
        {state.step !== 'idle' && (
          <article className="reply">
            <h2>{state.question}</h2>
            {state.step === 'asking' && <Waiting reading={state.reading} />}
            {state.step === 'failed' && (
              <p className="warning">
                <Icon name="alert" />
                {state.message}
              </p>
            )}
            {state.step === 'done' && <ReplyBody reply={state.reply} />}
          </article>
        )}
      </div>
      <section className="examples">
        <h2>{copy.ask.examples}</h2>
        <p className="quiet">{copy.ask.examplesHelp}</p>
        <ul>
          {EXAMPLES.map((example) => (
            <li key={example}>
              <button type="button" disabled={isAsking} onClick={() => onAsk(example)}>
                {example}
                {isAsking && state.question === example ? <Dots /> : <Icon name="next" />}
              </button>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

const SLOW_AFTER = 8000;

/** 답을 기다리는 동안 AI가 실제로 읽고 있는 공지를 보여 준다. */
function Waiting({ reading }: { reading: string[] }) {
  const [isSlow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), SLOW_AFTER);
    return () => clearTimeout(timer);
  }, []);
  const text = isSlow
    ? copy.ask.slow
    : reading.length > 0
      ? fill(copy.ask.reading, { '공지 수': reading.length })
      : copy.ask.searching;
  return (
    <>
      <p className="reply-text waiting">
        <Dots />
        <span key={text}>{text}</span>
      </p>
      {reading.length > 0 && (
        <ul className="reading" aria-hidden="true">
          {reading.map((title, order) => (
            <li key={title} style={{ '--order': order } as CSSProperties}>
              <Icon name="paper" />
              {title}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function Dots() {
  return (
    <span className="dots" aria-hidden="true">
      <i />
      <i />
      <i />
    </span>
  );
}

function ReplyBody({ reply }: { reply: Reply }) {
  const conflicts = reply.passages.filter((passage) => passage.sourceId === null);
  const sources = reply.passages.filter((passage) => passage.sourceId !== null);
  return (
    <>
      {reply.kind === 'answer' && (
        <>
          <p className="reply-text">{reply.text}</p>
          <p className="quiet">{copy.ask.answered}</p>
        </>
      )}
      {reply.kind === 'passages' && <p className="reply-text">{copy.ask.onlyPassages}</p>}
      {reply.kind === 'none' && <NoAnswer />}
      {conflicts.map((passage) => (
        <ConflictBox key={passage.id} id={passage.conflictId!} open />
      ))}
      {sources.length > 0 && (
        <>
          <h3>{reply.kind === 'none' ? copy.ask.nearSources : copy.ask.sources}</h3>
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
    </>
  );
}

function NoAnswer() {
  return (
    <>
      <p className="reply-text">{copy.ask.notFound}</p>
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
