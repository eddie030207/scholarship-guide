import { useState, type FormEvent } from 'react';
import { copy } from '../lib/copy.ts';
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
      <div aria-live="polite">
        {state.step === 'asking' && (
          <div className="reply">
            <h2>{state.question}</h2>
            <p className="reply-text" data-waiting="">{copy.ask.searching}</p>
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
        <h2>{copy.ask.examples}</h2>
        <p className="quiet">{copy.ask.examplesHelp}</p>
        <ul>
          {EXAMPLES.map((example) => (
            <li key={example}>
              <button type="button" disabled={isAsking} onClick={() => onAsk(example)}>
                {example}
                <Icon name="next" />
              </button>
            </li>
          ))}
        </ul>
      </section>
    </>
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
    </article>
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
