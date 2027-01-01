/** "2027-01-04"를 "1월 4일(월)"로 바꾼다. */
export function formatDay(date: string): string {
  const day = new Date(`${date}T00:00:00Z`);
  const weekday = '일월화수목금토'[day.getUTCDay()];
  return `${day.getUTCMonth() + 1}월 ${day.getUTCDate()}일(${weekday})`;
}

/** "2026-12-03"을 "2026.12.03"으로 바꾼다. */
export const formatDate = (date: string) => date.replaceAll('-', '.');

/** 남은 날을 "신청 마감까지 이틀 남았습니다." 꼴로 쓴다. 사흘은 나흘과 헷갈리는 사람이 많아 숫자로 쓴다. */
export function formatDaysLeft(name: string, days: number): string {
  if (days === 0) return `오늘이 ${name} 마감입니다.`;
  return `${name} 마감까지 ${{ 1: '하루', 2: '이틀' }[days] ?? `${days}일`} 남았습니다.`;
}

/** 단계의 날짜를 "1월 6일(수)부터 1월 8일(금)까지" 꼴로 쓴다. */
export function formatPeriod(startsOn: string | null, due: string): string {
  return startsOn ? `${formatDay(startsOn)}부터 ${formatDay(due)}까지` : `${formatDay(due)}까지`;
}
