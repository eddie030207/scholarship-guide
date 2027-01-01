'use client';

import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { SAMPLE_ANSWERS, SAMPLE_DAY, toProfile, type Answers } from '../lib/answers.ts';
import { courseData, programData } from '../lib/data.ts';
import { evaluate } from '../lib/eligibility.ts';
import { formatDay } from '../lib/format.ts';
import { recommend } from '../lib/recommend.ts';
import { forget, save, useSaved } from '../lib/saved.ts';
import { summarize } from '../lib/summary.ts';
import { useAsk } from '../lib/useAsk.ts';
import { useToday } from '../lib/useToday.ts';
import { goTo, useView, type View } from '../lib/view.ts';
import { Ask, ExampleList } from './Ask.tsx';
import { Logo } from './icons.tsx';
import { Panel } from './Panel.tsx';
import { Question } from './Questions.tsx';
import { Result } from './Result.tsx';
import { Start } from './Start.tsx';

/** 질문, 결과, AI 답을 한 화면씩 잇는다. 자격 계산은 모두 이 브라우저 안에서 한다. */
export function Guide({ children }: { children: ReactNode }) {
  const { answers, done, sample } = useSaved();
  const view = reachable(useView(), answers);
  const today = useToday();
  const { state, ask } = useAsk();
  const lines = summarize(answers);
  const day = today && sample ? SAMPLE_DAY : today;
  const outcome = useMemo(() => {
    const profile = toProfile(answers);
    if (!profile || !day) return null;
    const results = evaluate(profile, courseData, programData);
    return { profile, results, recommendation: recommend(results, programData, profile, day), today: day };
  }, [answers, day]);
  const isReady = answers.department !== null && answers.grade !== null;

  const main = useRef<HTMLElement>(null);
  const shownView = useRef(view);
  const showTop = () => {
    window.scrollTo(0, 0);
    main.current?.focus({ preventScroll: true });
  };
  useEffect(() => {
    if (shownView.current === view) return;
    shownView.current = view;
    showTop();
  }, [view]);

  // 예시 학생의 조건을 고치면 그때부터는 내 조건으로 본다.
  const change = (changes: Partial<Answers>) => save({ answers: { ...answers, ...changes }, sample: false });
  const toggle = (id: string) =>
    save({ done: done.includes(id) ? done.filter((item) => item !== id) : [...done, id] });
  const restart = () => {
    forget();
    goTo('major');
  };
  const askAndShow = (question: string) => {
    void ask(question);
    goTo('ask');
  };

  return (
    <div className="shell">
      <Panel lines={lines} view={view} isReady={isReady}>
        <h2>궁금한 것이 있나요?</h2>
        <ExampleList isAsking={state.step === 'asking'} onAsk={askAndShow} limit={2} />
        <a className="ask-link" href="#ask">
          직접 물어보기
        </a>
      </Panel>
      <div className="page">
        <header className="topbar">
          <a className="brand" href="#start">
            <Logo />
            장학금 길잡이
          </a>
          {view === 'start' || view === 'result' || (!isReady && view !== 'ask') ? (
            <a href="#ask">질문하기</a>
          ) : (
            <a href={isReady ? '#result' : '#start'}>{isReady ? '결과 보기' : '처음으로'}</a>
          )}
        </header>
        <main ref={main} tabIndex={-1}>
          <div key={view} className="view" data-view={view}>
            {sample && view !== 'start' && view !== 'ask' && (
              <p className="sample">
                예시 학생({answers.grade}학년, {lines[2].value})의 {formatDay(SAMPLE_DAY)} 결과입니다.{' '}
                <button className="link" type="button" onClick={restart}>
                  비우고 내 조건 고르기
                </button>
              </p>
            )}
            {view === 'start' && (
              <Start
                today={today}
                hasAnswers={isReady && !sample}
                onBegin={() => sample && forget()}
                onSample={() => {
                  save({ answers: SAMPLE_ANSWERS, done: [], sample: true });
                  goTo('result');
                }}
              />
            )}
            {view === 'result' && outcome && (
              <>
                {!sample && (
                  <p className="conditions">
                    {lines[1].value}, {lines[2].value}
                    <a href="#major">조건 바꾸기</a>
                  </p>
                )}
                <Result
                  outcome={outcome}
                  done={done}
                  onToggle={toggle}
                  onApplied={(appliedThisTerm) => {
                    save({ answers: { ...answers, appliedThisTerm } });
                    showTop();
                  }}
                >
                  <section className="ask-entry">
                    <h2>궁금한 것이 있나요?</h2>
                    <a className="ask-link" href="#ask">
                      공지에 대해 물어보기
                    </a>
                  </section>
                </Result>
              </>
            )}
            {view === 'ask' && <Ask state={state} onAsk={(question) => void ask(question)} />}
            {view !== 'start' && view !== 'result' && view !== 'ask' && (
              <Question view={view} answers={answers} onChange={change} />
            )}
          </div>
        </main>
        <footer>
          {children}
          {answers.department && (
            <button className="link" type="button" onClick={restart}>
              이 브라우저에 저장된 내 조건 지우기
            </button>
          )}
        </footer>
      </div>
    </div>
  );
}

/** 앞 질문에 답하지 않고 주소로 바로 들어오면, 먼저 답해야 하는 질문을 보여 준다. */
function reachable(view: View, { department, grade }: Answers): View {
  if (view === 'start' || view === 'ask' || view === 'major') return view;
  if (!department) return 'major';
  return !grade ? 'year' : view;
}
