import type { Status } from '../lib/types.ts';

/** 겹친 카드 두 장을 본뜬 로고다. */
export function Logo() {
  return (
    <svg viewBox="0 0 32 32" width="26" height="26" aria-hidden="true">
      <rect x="6" y="3" width="20" height="14" rx="4" fill="#a9c6f8" />
      <rect x="2" y="9" width="28" height="20" rx="5.5" fill="#1f62d4" />
      <path d="M8 22h9" fill="none" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" />
    </svg>
  );
}

const PATHS = {
  back: 'M15 5l-7 7 7 7',
  down: 'M6 9l6 6 6-6',
  next: 'M9 5l7 7-7 7',
  out: 'M8 16l8-8M9 8h7v7',
  send: 'M12 19V5.5M6 11l6-6 6 6',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  question: 'M9 9a3 3 0 1 1 4.4 2.7c-1 .6-1.4 1.2-1.4 2.3M12 17.5v.1',
  minus: 'M7 12h10',
  alert: 'M12 7v6M12 16.8v.1',
  chat: 'M12 4.5c-4.6 0-8.2 2.9-8.2 6.6 0 2.1 1.2 4 3.1 5.2L6.3 19.7l3.8-2.2c.6.1 1.2.2 1.9.2 4.6 0 8.2-2.9 8.2-6.6S16.6 4.5 12 4.5Z',
  calendar: 'M4.5 8A2.5 2.5 0 0 1 7 5.5h10A2.5 2.5 0 0 1 19.5 8v9a2.5 2.5 0 0 1-2.5 2.5H7A2.5 2.5 0 0 1 4.5 17zM4.5 10h15M8.5 3.5v4M15.5 3.5v4',
  user: 'M12 12a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM5 19.5c.8-3.3 3.6-4.8 7-4.8s6.2 1.5 7 4.8',
  pen: 'M5 19l1-4L16 5l3 3L9 18z',
  paper: 'M7 4h7l4 4v12H7zM10 12h5M10 15.5h5',
  certificate: 'M6 14V4h12v10M9 8h6M12 18.3a2.8 2.8 0 1 0 0-5.6 2.8 2.8 0 0 0 0 5.6ZM10.5 18l-.5 3 2-1 2 1-.5-3',
  book: 'M5 6.5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2zM5 9.5h14M9 14.5h6',
  survey: 'M6 4.5h12v15H6zM9 9l1.2 1.2L12.5 8M9 14.5l1.2 1.2 2.3-2.2M14.5 9.5h1M14.5 15h1',
};

export type IconName = keyof typeof PATHS;

export function Icon({ name }: { name: IconName }) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" className="icon">
      <path d={PATHS[name]} />
    </svg>
  );
}

const STATUS_ICONS: Record<Status, IconName> = { pass: 'check', check: 'question', fail: 'minus' };

export function StatusIcon({ status }: { status: Status }) {
  return (
    <span className="status-icon" data-status={status}>
      <Icon name={STATUS_ICONS[status]} />
    </span>
  );
}
