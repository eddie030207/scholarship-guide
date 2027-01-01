import type { Status } from '../lib/types.ts';

/** 표지판 모양의 로고다. */
export function ArrowMark() {
  return (
    <svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
      <rect width="32" height="32" rx="7" fill="var(--sign)" />
      <rect x="3" y="3" width="26" height="26" rx="4.5" fill="none" stroke="#fff" strokeWidth="1.5" />
      <path d="M11 21 21 11M13 11h8v8" fill="none" stroke="#fff" strokeWidth="3" />
    </svg>
  );
}

/** 지금 할 수 있으면 직진, 나중에 할 일이면 오른쪽으로 꺾이는 화살표다. */
export function RoadArrow({ later }: { later: boolean }) {
  return (
    <svg viewBox="0 0 28 28" width="28" height="28" aria-hidden="true" className="road-arrow">
      <path
        d={later ? 'M7 25V15q0-4 4-4h11M16 4l7 7-7 7' : 'M14 25V5M6 12l8-8 8 8'}
        fill="none"
        stroke="currentColor"
        strokeWidth="3.5"
      />
    </svg>
  );
}

const STATUS_PATHS: Record<Status, string> = {
  pass: 'M5.5 10.5 9 14l6-8',
  check: 'M7.6 7.8a2.5 2.5 0 1 1 3.7 2.2c-.9.5-1.3 1-1.3 1.9M10 14.6v.1',
  fail: 'M6 10h8',
};

export function StatusIcon({ status }: { status: Status }) {
  return (
    <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" className="status-icon" data-status={status}>
      <circle cx="10" cy="10" r="9.5" fill="currentColor" />
      <path
        d={STATUS_PATHS[status]}
        fill="none"
        stroke="#fff"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
