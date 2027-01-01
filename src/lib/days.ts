// 오늘부터 마지막 마감까지를 한 줄에 7일씩 그릴 수 있게 나눈다.
import { daysBetween } from './eligibility.ts';
import type { PlannedStep } from './recommend.ts';

export interface Day {
  date: string;
  /** 달이 바뀌는 날은 "2/1"처럼 달까지 쓴다. */
  label: string;
  weekday: string;
  isToday: boolean;
  isSunday: boolean;
}

/** 한 줄 안에서 단계 하나가 차지하는 칸이다. 줄이 넘어가면 여러 막대로 나뉜다. */
export interface Bar {
  stepId: string;
  name: string;
  from: number;
  to: number;
  starts: boolean;
  ends: boolean;
  /** 이름은 나뉜 막대 중 가장 긴 것에 한 번만 쓴다. */
  named: boolean;
}

export interface Week {
  days: Day[];
  bars: Bar[];
}

const DAYS = 7;
const MAX_WEEKS = 5;

export const addDays = (date: string, count: number) =>
  new Date(Date.parse(date) + count * 86_400_000).toISOString().slice(0, 10);

export function buildWeeks(today: string, steps: PlannedStep[], maxWeeks = MAX_WEEKS): Week[] {
  const lastDue = steps.map((step) => step.due).sort().at(-1)!;
  const count = Math.min(maxWeeks, Math.floor(daysBetween(today, lastDue) / DAYS) + 1);
  const bars = steps.map((step) => splitBar(step, today, count));
  return Array.from({ length: count }, (_, row) => ({
    days: Array.from({ length: DAYS }, (_, column) => describeDay(addDays(today, row * DAYS + column), today)),
    bars: bars.flatMap((pieces) => pieces.filter((piece) => piece.row === row).map(({ bar }) => bar)),
  }));
}

/** 단계 하나의 기간을 줄마다 잘라서 막대로 만든다. */
function splitBar({ stepId, name, startsOn, due }: PlannedStep, today: string, weeks: number) {
  const start = daysBetween(today, startsOn ?? today);
  const end = daysBetween(today, due);
  const pieces = Array.from({ length: weeks }, (_, row) => {
    const first = row * DAYS;
    const from = Math.max(start, first);
    const to = Math.min(end, first + DAYS - 1);
    return { row, from, to, length: to - from + 1 };
  }).filter((piece) => piece.length > 0);
  const longest = Math.max(...pieces.map((piece) => piece.length));
  const namedRow = pieces.find((piece) => piece.length === longest)?.row;
  return pieces.map(({ row, from, to }) => ({
    row,
    bar: {
      stepId,
      name,
      from: from - row * DAYS,
      to: to - row * DAYS,
      starts: from === start,
      ends: to === end,
      named: row === namedRow,
    },
  }));
}

function describeDay(date: string, today: string): Day {
  const day = new Date(`${date}T00:00:00Z`);
  const number = day.getUTCDate();
  return {
    date,
    label: number === 1 ? `${day.getUTCMonth() + 1}/1` : String(number),
    weekday: '일월화수목금토'[day.getUTCDay()],
    isToday: date === today,
    isSunday: day.getUTCDay() === 0,
  };
}
