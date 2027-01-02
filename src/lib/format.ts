const partsOf = (date: string) => {
  const day = new Date(`${date}T00:00:00Z`);
  return { month: day.getUTCMonth() + 1, date: day.getUTCDate(), weekday: '일월화수목금토'[day.getUTCDay()] };
};

/** "2027-01-04"를 "1월 4일(월)"로 바꾼다. */
export function formatDay(text: string): string {
  const { month, date, weekday } = partsOf(text);
  return `${month}월 ${date}일(${weekday})`;
}

/** "2026-12-03"을 "2026.12.03"으로 바꾼다. */
export const formatDate = (date: string) => date.replaceAll('-', '.');

/** 남은 날을 센다. 사흘은 나흘과 헷갈리는 사람이 많아 숫자로 쓴다. */
export const formatLeft = (days: number): string => ({ 1: '하루', 2: '이틀' })[days] ?? `${days}일`;

/** 단계의 날짜를 "1월 6일(수)부터 1월 8일(금)까지" 꼴로 쓴다. */
export function formatPeriod(startsOn: string | null, due: string): string {
  return startsOn ? `${formatDay(startsOn)}부터 ${formatDay(due)}까지` : `${formatDay(due)}까지`;
}

/** 카드처럼 좁은 자리에 "1월 6일~8일" 꼴로 쓴다. */
export function formatRange(startsOn: string | null, due: string): string {
  if (!startsOn) return formatDay(due);
  const [start, end] = [partsOf(startsOn), partsOf(due)];
  return `${start.month}월 ${start.date}일~${start.month === end.month ? '' : `${end.month}월 `}${end.date}일`;
}
