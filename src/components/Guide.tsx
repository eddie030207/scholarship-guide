'use client';

import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { SAMPLE_ANSWERS, SAMPLE_DAY, toProfile, type Answers } from '../lib/answers.ts';
import { copy, fill } from '../lib/copy.ts';
import { fillUnasked, hasUnasked, pickedCourses } from '../lib/courses.ts';
import { courseData, programData } from '../lib/data.ts';
import { evaluate } from '../lib/eligibility.ts';
import { formatDay } from '../lib/format.ts';
import { recommend } from '../lib/recommend.ts';
import { forget, save, useSaved } from '../lib/saved.ts';
import { useAsk } from '../lib/useAsk.ts';
import { usePinnedDay, useToday } from '../lib/useToday.ts';
import { goTo, isQuestion, useView, type View } from '../lib/view.ts';
import { Ask } from './Ask.tsx';
import { Icon, Logo } from './icons.tsx';
import { Question } from './Questions.tsx';
import { Result } from './Result.tsx';
import { Start } from './Start.tsx';

/** 질문, 결과, AI 답을 한 화면씩 잇는다. 자격 계산은 모두 이 브라우저 안에서 한다. */
export function Guide({ children }: { children: ReactNode }) {
  const { answers, done, sample, seen } = useSaved();
  const requested = useView();
  const view = reachable(requested, answers);
  const today = useToday();
  const pinned = usePinnedDay();
  const { state, ask } = useAsk();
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
    // 예시를 보다가 질문으로 가면 예시의 과목과 체크가 내 것에 섞이지 않게 먼저 비운다.
    if (sample && isQuestion(requested)) forget();
    // 아직 열 수 없는 화면이면 주소도 보이는 화면에 맞춘다. 그러지 않으면 답하는 도중에 질문을 건너뛴다.
    else if (requested !== view) location.replace(`#${view}`);
  }, [sample, requested, view]);
  useEffect(() => {
    if (view === 'when' && hasUnasked(answers, courseData)) {
      save({ answers: { ...answers, picks: fillUnasked(answers, courseData) } });
    }
    if (view === 'result' && !sample && !seen) save({ seen: true });
  }, [view, answers, sample, seen]);
  useEffect(() => {
    if (shownView.current === view) return;
    shownView.current = view;
    showTop();
  }, [view]);

  const change = (changes: Partial<Answers>) => save({ answers: { ...answers, ...changes } });
  const toggle = (id: string) =>
    save({ done: done.includes(id) ? done.filter((item) => item !== id) : [...done, id] });
  const restart = () => {
    forget();
    goTo('major');
  };

  return (
    <>
      {pinned && (
        <p className="pinned">
          {fill(copy.pinned.note, { 날짜: formatDay(pinned) })} <a href={`/#${view}`}>{copy.pinned.leave}</a>
        </p>
      )}
      <div className="page" data-view={view}>
        <header className="topbar">
          <a className="brand" href="#start">
            <Logo />
            {copy.common.brand}
          </a>
          <nav>
            {view === 'result' && !sample && <a href="#major">{copy.common.edit}</a>}
            {view === 'ask' && (isReady ? <a href="#result">{copy.common.result}</a> : <a href="#start">{copy.common.home}</a>)}
            {view !== 'ask' && (
              <a href="#ask">
                <Icon name="chat" />
                {copy.common.ask}
              </a>
            )}
          </nav>
        </header>
        <main ref={main} tabIndex={-1}>
          <div key={view} className="view">
            {sample && view === 'result' && (
              <p className="sample">
                {fill(copy.sample.note, {
                  날짜: formatDay(SAMPLE_DAY),
                  학년: answers.grade!,
                  '과목 수': pickedCourses(answers, courseData).length,
                })}{' '}
                <button className="link" type="button" onClick={restart}>
                  {copy.sample.leave}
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
              <Result
                outcome={outcome}
                done={done}
                onToggle={toggle}
                onApplied={(appliedThisTerm) => {
                  save({ answers: { ...answers, appliedThisTerm } });
                  showTop();
                }}
              />
            )}
            {view === 'ask' && <Ask state={state} onAsk={(question) => void ask(question)} />}
            {isQuestion(view) && <Question view={view} answers={answers} onChange={change} hasResult={seen} />}
          </div>
        </main>
        {!isQuestion(view) && (
          <footer>
            {children}
            {answers.department && (
              <button className="link" type="button" onClick={restart}>
                {copy.footer.forget}
              </button>
            )}
          </footer>
        )}
      </div>
    </>
  );
}

/** 답하지 않고 결과 주소로 바로 들어오면 첫 화면을, 질문 주소로 들어오면 먼저 답해야 하는 질문을 보여 준다. */
function reachable(view: View, answers: Answers): View {
  const { department, grade } = answers;
  if (view === 'start' || view === 'ask') return view;
  if (department && grade) {
    if (view === 'when' && pickedCourses(answers, courseData).length === 0) return 'courses';
    return view === 'result' && hasUnasked(answers, courseData) ? 'when' : view;
  }
  if (view === 'result') return 'start';
  return view === 'major' || !department ? 'major' : 'year';
}
