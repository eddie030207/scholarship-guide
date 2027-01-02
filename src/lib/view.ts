// 지금 보고 있는 화면을 주소의 # 뒤에 적는다. 그래서 휴대폰의 뒤로 가기로 앞 질문에 돌아갈 수 있다.
import { useSyncExternalStore } from 'react';

export const QUESTIONS = ['major', 'year', 'courses', 'when', 'history'] as const;
export type QuestionView = (typeof QUESTIONS)[number];
export type View = 'start' | QuestionView | 'result' | 'ask';

export const isQuestion = (view: View): view is QuestionView =>
  (QUESTIONS as readonly string[]).includes(view);

const VIEWS: readonly string[] = [...QUESTIONS, 'result', 'ask'];

function read(): View {
  const name = location.hash.slice(1);
  return VIEWS.includes(name) ? (name as View) : 'start';
}

function subscribe(listener: () => void) {
  addEventListener('hashchange', listener);
  return () => removeEventListener('hashchange', listener);
}

export const useView = () => useSyncExternalStore<View>(subscribe, read, () => 'start');

export const goTo = (view: View) => {
  location.hash = view;
};
