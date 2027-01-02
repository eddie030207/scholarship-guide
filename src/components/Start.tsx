import { copy } from '../lib/copy.ts';
import { programData } from '../lib/data.ts';
import { termPrograms } from '../lib/recommend.ts';
import { Card, CardEdge } from './Card.tsx';

interface Props {
  today: string | null;
  hasAnswers: boolean;
  /** 예시를 보다가 돌아왔으면 예시 조건을 비우고 시작한다. */
  onBegin: () => void;
  onSample: () => void;
}

/** 첫 화면이다. 이번 학기 장학금을 카드로 겹쳐 보여 준다. */
export function Start({ today, hasAnswers, onBegin, onSample }: Props) {
  const programs = termPrograms(programData, today);
  const hasEnded = today !== null && programs.every(({ steps }) => steps.length === 0);
  return (
    <div className="start">
      <div>
        <h1>{copy.start.title}</h1>
        <p className="audience">{copy.start.audience}</p>
        <p className="lead">{hasEnded ? copy.start.ended : copy.start.lead}</p>
      </div>
      {/* 금액이 가장 큰 첫 장학금을 맨 앞에 놓는다. */}
      <ul className="stack" data-waiting={today ? undefined : ''}>
        {programs.toReversed().map(({ program, steps }, index) => (
          <li key={program.id}>
            {index === programs.length - 1 ? (
              <Card program={program} steps={steps} />
            ) : (
              <CardEdge program={program} steps={steps} />
            )}
          </li>
        ))}
      </ul>
      <div className="start-actions">
        <div className="actions">
          {hasAnswers ? (
            <>
              <a className="button" href="#result">
                {copy.start.mine}
              </a>
              <a className="button" data-kind="soft" href="#major">
                {copy.common.edit}
              </a>
            </>
          ) : (
            <>
              <a className="button" href="#major" onClick={onBegin}>
                {copy.start.begin}
              </a>
              <button className="button" data-kind="soft" type="button" onClick={onSample}>
                {copy.start.sample}
              </button>
            </>
          )}
        </div>
        <p className="quiet">{copy.start.promise}</p>
      </div>
    </div>
  );
}
