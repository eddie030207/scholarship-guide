import type { ReactNode } from 'react';
import { documentOf } from '../lib/data.ts';
import { formatPeriod } from '../lib/format.ts';
import { dueOf, startOf } from '../lib/recommend.ts';
import type { DocumentItem, Step } from '../lib/types.ts';
import { ConflictBox, EvidenceList } from './Evidence.tsx';
import { Icon } from './icons.tsx';

interface Props {
  step: Step;
  today: string;
  done: string[];
  onToggle: (documentId: string) => void;
  children?: ReactNode;
}

/** 한 단계에서 낼 것을 체크 목록으로 보여 준다. 제목의 색은 달력 막대와 같다. */
export function StepGroup({ step, today, done, onToggle, children }: Props) {
  const documents = step.documentIds.map(documentOf);
  return (
    <section className="group">
      <h3 data-step={step.id}>{step.name}할 때</h3>
      <p className="period">
        {formatPeriod(startOf(step, today), dueOf(step, today))}{' '}
        {step.places.map((place, index) => (
          <span key={place.url}>
            {index > 0 && ' 또는 '}
            <a href={place.url} target="_blank" rel="noreferrer">
              {place.name}
            </a>
          </span>
        ))}
        에서 냅니다.
      </p>
      {step.conflictId && <ConflictBox id={step.conflictId} />}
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
      <EvidenceList evidence={documents.flatMap((document) => document.evidence)} />
      {children}
    </section>
  );
}

function Task({ document, isDone, onToggle }: { document: DocumentItem; isDone: boolean; onToggle: () => void }) {
  return (
    <li>
      <label>
        <input type="checkbox" checked={isDone} onChange={onToggle} />
        <span className="box">
          <Icon name="check" />
        </span>
        <strong>{document.name}</strong>
      </label>
      <p>
        {document.how}{' '}
        {document.url && (
          <a href={document.url} target="_blank" rel="noreferrer">
            {document.urlName}
          </a>
        )}
      </p>
    </li>
  );
}
