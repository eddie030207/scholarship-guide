import { useSyncExternalStore } from 'react';

const seoulDate = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(new Date());

/** 신청이 끝난 뒤에도 신청 기간의 화면을 볼 수 있게, 주소에 ?day=2027-01-02처럼 적은 날짜다. */
function pinnedDay(): string | null {
  const day = new URLSearchParams(location.search).get('day');
  return day && /^\d{4}-\d{2}-\d{2}$/.test(day) && !Number.isNaN(Date.parse(day)) ? day : null;
}

function subscribe(onChange: () => void) {
  const timer = setInterval(onChange, 60_000);
  return () => clearInterval(timer);
}

/** 미리 만들어 둔 화면에는 오늘 날짜가 없으므로, 브라우저에서 열린 뒤에 서울 날짜를 돌려준다. */
export const useToday = () =>
  useSyncExternalStore<string | null>(subscribe, () => pinnedDay() ?? seoulDate(), () => null);

export const usePinnedDay = () => useSyncExternalStore<string | null>(subscribe, pinnedDay, () => null);
