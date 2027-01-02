// 고른 조건과 체크한 할 일을 이 브라우저에만 남긴다. 다시 열었을 때 처음부터 고르지 않게 하려는 것이고, 어디에도 보내지 않는다.
import { useSyncExternalStore } from 'react';
import { EMPTY_ANSWERS, PICK_TERMS, type Answers } from './answers.ts';
import { courseData } from './data.ts';

export interface Saved {
  answers: Answers;
  /** 체크한 할 일의 번호다. */
  done: string[];
  /** 내 조건이 아니라 예시 학생의 결과를 보는 중이면 true다. */
  sample: boolean;
  /** 내 결과를 한 번이라도 봤으면 true다. 조건을 바꿀 때 바로 결과로 돌아갈 수 있게 한다. */
  seen: boolean;
}

const KEY = 'scholarship-guide:v1';
const EMPTY: Saved = { answers: EMPTY_ANSWERS, done: [], sample: false, seen: false };

let current: Saved | null = null;
const listeners = new Set<() => void>();

function read(): Saved {
  if (!current) {
    try {
      current = clean({ ...EMPTY, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') });
    } catch {
      // 저장소를 막아 둔 브라우저에서도 화면은 그대로 쓸 수 있다.
      current = EMPTY;
    }
  }
  return current;
}

/** 저장한 뒤에 과목표가 바뀌어 없어진 과목은 뺀다. */
function clean(saved: Saved): Saved {
  const known = new Set(courseData.courses.map((course) => course.id));
  const picks = Object.fromEntries(
    Object.entries(saved.answers.picks).filter(([id, term]) => known.has(id) && (term === null || term in PICK_TERMS)),
  );
  return { ...saved, answers: { ...EMPTY_ANSWERS, ...saved.answers, picks } };
}

export function save(changes: Partial<Saved>) {
  current = { ...read(), ...changes };
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    // 저장하지 못해도 지금 화면에서는 계속 쓸 수 있다.
  }
  for (const listener of listeners) listener();
}

export function forget() {
  save(EMPTY);
  try {
    localStorage.removeItem(KEY);
  } catch {
    // 저장소를 막아 둔 브라우저에는 지울 것도 없다.
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const useSaved = () => useSyncExternalStore(subscribe, read, () => EMPTY);
