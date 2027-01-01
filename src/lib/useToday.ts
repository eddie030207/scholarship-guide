import { useSyncExternalStore } from 'react';

const seoulDate = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(new Date());

function subscribe(onChange: () => void) {
  const timer = setInterval(onChange, 60_000);
  return () => clearInterval(timer);
}

/** 미리 만들어 둔 화면에는 오늘 날짜가 없으므로, 브라우저에서 열린 뒤에 서울 날짜를 돌려준다. */
export const useToday = () => useSyncExternalStore<string | null>(subscribe, seoulDate, () => null);
