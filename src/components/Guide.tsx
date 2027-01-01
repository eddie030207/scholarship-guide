'use client';

import { useMemo, useState } from 'react';
import { EMPTY_ANSWERS, SAMPLE_ANSWERS, toProfile, type Answers } from '../lib/answers.ts';
import { courseData, programData, programOf } from '../lib/data.ts';
import { evaluate } from '../lib/eligibility.ts';
import { recommend } from '../lib/recommend.ts';
import { useToday } from '../lib/useToday.ts';
import { ProfileForm } from './ProfileForm.tsx';
import { daysLabel, Results } from './Results.tsx';

/** 입력과 결과를 한 화면에서 잇는다. 계산은 모두 이 브라우저 안에서 한다. */
export function Guide() {
  const [answers, setAnswers] = useState<Answers>(EMPTY_ANSWERS);
  const today = useToday();
  const outcome = useMemo(() => {
    const profile = toProfile(answers);
    if (!profile || !today) return null;
    const results = evaluate(profile, courseData, programData);
    return { profile, results, recommendation: recommend(results, programData, profile, today), today };
  }, [answers, today]);

  const first = outcome?.recommendation?.steps[0];
  return (
    <>
      <div className="quick">
        <button type="button" onClick={() => setAnswers(SAMPLE_ANSWERS)}>
          예시로 채워 보기
        </button>
        <button type="button" onClick={() => setAnswers(EMPTY_ANSWERS)}>
          모두 지우기
        </button>
      </div>
      <div className="columns">
        <div className="inputs">
          <ProfileForm
            answers={answers}
            onChange={(changes) => setAnswers((current) => ({ ...current, ...changes }))}
          />
          {outcome && (
            <a className="jump" href="#result">
              <span>
                {first
                  ? `${programOf(outcome.recommendation!.programId).name} ${first.name}`
                  : '지금 신청할 수 있는 것이 없습니다'}
              </span>
              <strong>{first ? daysLabel(first.daysLeft) : '결과 보기'}</strong>
            </a>
          )}
        </div>
        <Results outcome={outcome} />
      </div>
    </>
  );
}
