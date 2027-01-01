import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDays, buildWeeks } from '../src/lib/days.ts';
import type { PlannedStep } from '../src/lib/recommend.ts';

const step = (stepId: string, startsOn: string | null, due: string): PlannedStep => ({
  stepId,
  name: stepId,
  startsOn,
  due,
  daysLeft: 0,
  late: false,
});

test('마감이 일주일 안이면 오늘부터 7일을 한 줄로 그린다', () => {
  const weeks = buildWeeks('2027-01-02', [
    step('apply', null, '2027-01-04'),
    step('supplement', '2027-01-06', '2027-01-08'),
  ]);
  assert.equal(weeks.length, 1);
  assert.deepEqual(
    weeks[0].days.map((day) => `${day.weekday}${day.label}`),
    ['토2', '일3', '월4', '화5', '수6', '목7', '금8'],
  );
  assert.deepEqual(
    weeks[0].bars.map(({ from, to, starts, ends }) => [from, to, starts, ends]),
    [
      [0, 2, true, true],
      [4, 6, true, true],
    ],
  );
});

test('마감이 멀면 줄을 나누고 막대도 이어서 그린다', () => {
  const weeks = buildWeeks('2027-01-02', [step('apply', null, '2027-01-17')]);
  assert.equal(weeks.length, 3);
  assert.deepEqual(
    weeks.map(({ bars: [bar] }) => [bar.from, bar.to, bar.starts, bar.ends]),
    [
      [0, 6, true, false],
      [0, 6, false, false],
      [0, 1, false, true],
    ],
  );
});

test('나뉜 막대에는 가장 긴 것에 한 번만 이름을 쓴다', () => {
  const named = (today: string) =>
    buildWeeks(today, [step('supplement', '2027-01-06', '2027-01-08')]).flatMap(({ bars }) =>
      bars.map((bar) => bar.named),
    );
  assert.deepEqual(named('2027-01-02'), [true]);
  // 12월 31일에 보면 1월 6일은 첫 줄의 마지막 칸이고, 나머지 이틀이 다음 줄로 넘어간다.
  assert.deepEqual(named('2026-12-31'), [false, true]);
});

test('줄 수를 정하면 그만큼만 그리고, 이어진다는 표시를 남긴다', () => {
  const weeks = buildWeeks('2027-01-02', [step('basic', null, '2027-01-17')], 1);
  assert.equal(weeks.length, 1);
  assert.equal(weeks[0].bars[0].ends, false);
});

test('오늘이 마감이면 오늘 한 칸만 칠한다', () => {
  const [week] = buildWeeks('2027-01-17', [step('apply', null, '2027-01-17')]);
  assert.deepEqual([week.bars[0].from, week.bars[0].to], [0, 0]);
  assert.equal(week.days[0].isToday, true);
});

test('달이 바뀌면 달까지 쓰고, 마감이 아주 멀어도 5줄을 넘지 않는다', () => {
  const weeks = buildWeeks('2027-01-30', [step('apply', null, '2027-06-30')]);
  assert.equal(weeks[0].days[2].label, '2/1');
  assert.equal(weeks.length, 5);
  assert.equal(addDays('2027-02-28', 1), '2027-03-01');
});
