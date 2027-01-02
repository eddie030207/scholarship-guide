// 마감일을 휴대폰과 컴퓨터 달력에 넣을 수 있는 iCalendar(RFC 5545) 파일로 만든다.

export interface CalendarEntry {
  id: string;
  title: string;
  due: string;
  description: string;
  url: string;
}

/** 마감일마다 종일 일정을 만들고, 전날 오전 9시에 알린다. */
export function toCalendar(entries: CalendarEntry[], now: Date): string {
  const stamp = now.toISOString().replace(/[-:]|\.\d{3}/g, '');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//scholarship-guide//KO',
    'CALSCALE:GREGORIAN',
    ...entries.flatMap((entry) => [
      'BEGIN:VEVENT',
      `UID:${entry.id}-${entry.due}@scholarship-guide`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${compact(entry.due)}`,
      `DTEND;VALUE=DATE:${compact(addDays(entry.due, 1))}`,
      `SUMMARY:${escapeText(entry.title)}`,
      `DESCRIPTION:${escapeText(entry.description)}`,
      `URL:${entry.url}`,
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${escapeText(entry.title)}`,
      'TRIGGER:-PT15H',
      'END:VALARM',
      'END:VEVENT',
    ]),
    'END:VCALENDAR',
  ];
  return `${lines.map(fold).join('\r\n')}\r\n`;
}

const compact = (date: string) => date.replaceAll('-', '');

const addDays = (date: string, count: number) =>
  new Date(Date.parse(date) + count * 86_400_000).toISOString().slice(0, 10);

const escapeText = (text: string) => text.replace(/[\\;,]/g, '\\$&').replaceAll('\n', '\\n');

const encoder = new TextEncoder();

/** 한 줄이 75바이트를 넘으면 안 되므로, 한글이 중간에 잘리지 않게 나눈다. */
function fold(line: string): string {
  let result = '';
  let size = 0;
  for (const char of line) {
    const bytes = encoder.encode(char).length;
    if (size + bytes > 75) {
      result += '\r\n ';
      size = 1;
    }
    result += char;
    size += bytes;
  }
  return result;
}
