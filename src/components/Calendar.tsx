import type { Bar, Week } from '../lib/days.ts';

/** 가장 좁은 휴대폰에서 달력 한 칸의 너비다. */
const NARROWEST_DAY = 42;

/** 오늘부터 마감까지를 그린다. 막대 하나가 할 일 하나의 기간이다. */
export function Calendar({ weeks, label }: { weeks: Week[]; label: string }) {
  return (
    <div className="calendar" role="img" aria-label={label}>
      {weeks.map(({ days, bars }) => (
        <div key={days[0].date} className="week">
          {days.map((day, column) => (
            <span
              key={day.date}
              className="day"
              data-today={day.isToday || undefined}
              data-sunday={day.isSunday || undefined}
              style={{ gridColumn: column + 1 }}
            >
              <small>{day.isToday ? '오늘' : day.weekday}</small>
              {day.label}
            </span>
          ))}
          {bars.map((bar) => (
            <BarLine key={bar.stepId} bar={bar} />
          ))}
        </div>
      ))}
    </div>
  );
}

function BarLine({ bar }: { bar: Bar }) {
  const length = bar.to - bar.from + 1;
  const isInside = !bar.named || widthOf(bar.name) <= length * NARROWEST_DAY;
  const columns = isInside ? length : 7 - bar.from;
  return (
    <span className="bar-line" style={{ gridColumn: `${bar.from + 1} / span ${columns}` }}>
      <span
        className="bar"
        data-step={bar.stepId}
        data-starts={bar.starts || undefined}
        data-ends={bar.ends || undefined}
        style={{ width: `${(length / columns) * 100}%` }}
      >
        {isInside && bar.named && bar.name}
      </span>
      {!isInside && <span className="bar-name">{bar.name}</span>}
    </span>
  );
}

/** 글자 너비를 어림한다. 막대보다 길면 이름을 막대 옆에 쓴다. */
const widthOf = (name: string) =>
  [...name].reduce((total, letter) => total + (/[가-힣]/.test(letter) ? 13.5 : 5), 12);
