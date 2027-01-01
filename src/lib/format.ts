/** "2027-01-04"를 "1월 4일(월)"로 바꾼다. */
export function formatDay(date: string): string {
  const day = new Date(`${date}T00:00:00Z`);
  const weekday = '일월화수목금토'[day.getUTCDay()];
  return `${day.getUTCMonth() + 1}월 ${day.getUTCDate()}일(${weekday})`;
}

/** "2026-12-03"을 "2026.12.03"으로 바꾼다. */
export const formatDate = (date: string) => date.replaceAll('-', '.');

/** 단계의 날짜를 "1월 6일(수)부터 1월 8일(금)까지" 꼴로 쓴다. */
export function formatPeriod(startsOn: string | null, due: string): string {
  return startsOn ? `${formatDay(startsOn)}부터 ${formatDay(due)}까지` : `${formatDay(due)}까지`;
}
