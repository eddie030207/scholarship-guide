import type { Status } from '../lib/types.ts';

/** 달력에 놓인 두 일정을 본뜬 로고다. */
export function Logo() {
  return (
    <svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true" className="logo">
      <rect width="32" height="32" rx="9" />
      <path d="M9 12h9M15 20h8" />
    </svg>
  );
}

const PATHS = {
  check: 'm4.5 10.4 3.7 3.7 7.3-8',
  question: 'M7.6 7.6a2.5 2.5 0 1 1 3.7 2.2c-.9.5-1.3 1-1.3 1.9M10 14.6v.1',
  minus: 'M6 10h8',
  alert: 'M10 5.4v5.4M10 14.3v.1',
  down: 'm5 7.5 5 5 5-5',
  back: 'm12 4.5-5.5 5.5 5.5 5.5',
  out: 'M8 4.5H4.5v11h11V12M11.5 3.5h5v5M16.5 3.5 9.5 10.5',
  calendar: 'M3.5 5.5h13v11h-13zM3.5 9.2h13M7 3.2v4M13 3.2v4',
  search: 'M8.8 3.5a5.3 5.3 0 1 1 0 10.6 5.3 5.3 0 0 1 0-10.6ZM12.8 12.8l3.9 3.9',
};

export function Icon({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" className="icon">
      <path d={PATHS[name]} />
    </svg>
  );
}

const STATUS_ICONS: Record<Status, keyof typeof PATHS> = { pass: 'check', check: 'question', fail: 'minus' };

export function StatusIcon({ status }: { status: Status }) {
  return (
    <span className="status-icon" data-status={status}>
      <Icon name={STATUS_ICONS[status]} />
    </span>
  );
}
