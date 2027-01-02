import type { ReactNode } from 'react';
import { copy, fill } from '../lib/copy.ts';
import { documentOf } from '../lib/data.ts';
import { formatDay } from '../lib/format.ts';
import { dueOf, startOf } from '../lib/recommend.ts';
import type { DocumentItem, Step } from '../lib/types.ts';
import { ConflictBox, EvidenceList } from './Evidence.tsx';
import { Fill } from './Fill.tsx';
import { Icon, type IconName } from './icons.tsx';

interface Props {
  step: Step;
  today: string;
  done: string[];
  onToggle: (documentId: string) => void;
  children?: ReactNode;
}

const ICONS: Record<string, IconName> = {
  signup: 'user',
  plan: 'pen',
  'result-report': 'paper',
  transcript: 'certificate',
  'transcript-basic': 'certificate',
  bankbook: 'book',
  survey: 'survey',
};

/** 한 단계에서 낼 것을 체크 목록으로 보여 준다. */
export function StepGroup({ step, today, done, onToggle, children }: Props) {
  const documents = step.documentIds.map(documentOf);
  const startsOn = startOf(step, today);
  const due = dueOf(step, today);
  const isPast = today > due;
  return (
    <section className="group">
      <h3>
        {startsOn
          ? fill(copy.todo.later, { 날짜: formatDay(startsOn), 단계: step.name })
          : fill(isPast ? copy.todo.past : copy.todo.now, { 단계: step.name })}
      </h3>
      <p className="quiet">
        <Fill
          text={isPast ? copy.todo.place : copy.todo.where}
          values={{
            날짜: formatDay(due),
            장소: step.places.map((place, index) => (
              <span key={place.url}>
                {index > 0 && copy.todo.or}
                <a href={place.url} target="_blank" rel="noreferrer">
                  {place.name}
                </a>
              </span>
            )),
          }}
        />
      </p>
      <ul className="tasks">
        {documents.map((document) => (
          <Task
            key={document.id}
            document={document}
            isDone={done.includes(document.id)}
            onToggle={() => onToggle(document.id)}
          />
        ))}
      </ul>
      {step.conflictId && <ConflictBox id={step.conflictId} />}
      <EvidenceList evidence={documents.flatMap((document) => document.evidence)} />
      {children}
    </section>
  );
}

function Task({ document, isDone, onToggle }: { document: DocumentItem; isDone: boolean; onToggle: () => void }) {
  return (
    <li>
      <label>
        <input type="checkbox" checked={isDone} onChange={onToggle} aria-label={document.name} />
        <span className="task-icon">
          <Icon name={ICONS[document.id] ?? 'paper'} />
        </span>
        <span>
          <strong>{document.name}</strong>
          <small>{document.how}</small>
          {document.url && (
            <a href={document.url} target="_blank" rel="noreferrer">
              {document.urlName}
              <Icon name="out" />
            </a>
          )}
        </span>
        <span className="box">
          <Icon name="check" />
        </span>
      </label>
    </li>
  );
}
