import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { EMPTY_ANSWERS, SAMPLE_ANSWERS, toProfile, type Answers } from '../src/lib/answers.ts';
import { toCalendar } from '../src/lib/calendar.ts';
import { evaluate } from '../src/lib/eligibility.ts';
import { fillUnasked, hasUnasked, pickedCourses } from '../src/lib/courses.ts';
import { formatDay, formatLeft, formatPeriod, formatRange } from '../src/lib/format.ts';
import { askIfApplied, closest, recommend, termPrograms } from '../src/lib/recommend.ts';
import type { CourseData, ProgramData } from '../src/lib/types.ts';

const read = (name: string) =>
  JSON.parse(readFileSync(new URL(`../data/${name}`, import.meta.url), 'utf8'));
const courses: CourseData = read('courses.json');
const programs: ProgramData = read('programs.json');

function plan(answers: Partial<Answers>, today: string) {
  const profile = toProfile({ ...SAMPLE_ANSWERS, ...answers })!;
  const results = evaluate(profile, courses, programs);
  return { results, recommendation: recommend(results, programs, profile, today) };
}

const INTERMEDIATE_PICKS: Answers['picks'] = {
  'ai-sprint': 'recent',
  'computer-algorithm': 'recent',
  'computer-network': 'old',
};

test('학과를 바꾸면 그 학과에서 쓸 수 없는 과목은 세지 않는다', () => {
  assert.equal(pickedCourses(SAMPLE_ANSWERS, courses).length, 7);
  const moved: Answers = { ...SAMPLE_ANSWERS, department: 'other' };
  // 융합 AI 트랙에도 있는 한 과목만 남는다.
  assert.equal(pickedCourses(moved, courses).length, 1);
  // 복수전공으로 다시 쓸 수 있게 되면 그대로 살아난다.
  assert.equal(pickedCourses({ ...moved, secondMajor: 'cse' }, courses).length, 7);
  // 대상인지가 안내마다 다른 전공도 그 트랙의 과목을 고를 수 있어야 한다.
  assert.equal(pickedCourses({ ...moved, department: 'design' }, courses).length, 7);
});

test('언제 들었는지 묻는 화면을 보여 준 뒤에는 누르지 않은 과목도 답한 것으로 본다', () => {
  const answers: Answers = { ...SAMPLE_ANSWERS, picks: { 'intro-ai': null, 'ai-sprint': 'recent', 'cloud-pbl': null } };
  assert.equal(hasUnasked(answers, courses), true);
  const picks = fillUnasked(answers, courses);
  assert.deepEqual(picks, { 'intro-ai': 'old', 'ai-sprint': 'recent', 'cloud-pbl': 'summer' });
  assert.equal(hasUnasked({ ...answers, picks }, courses), false);
});

test('지금 학과에서 보이지 않는 과목은 묻지 않았으므로 답한 것으로 보지 않는다', () => {
  const answers: Answers = { ...SAMPLE_ANSWERS, department: 'other', picks: { 'intro-ai': null, 'ai-sprint': null } };
  const picks = fillUnasked(answers, courses);
  assert.deepEqual(picks, { 'intro-ai': null, 'ai-sprint': 'old' });
  assert.equal(hasUnasked({ ...answers, picks }, courses), false);
  assert.equal(hasUnasked({ ...answers, picks, department: 'cse' }, courses), true);
  // 언제 들었는지 모르는 과목은 계산에 넣지 않는다.
  assert.deepEqual(toProfile({ ...answers, picks })?.courses, [{ courseId: 'ai-sprint', year: 2025, season: 'fall' }]);
});

test('학과나 학년을 고르지 않으면 계산하지 않는다', () => {
  assert.equal(toProfile(EMPTY_ANSWERS), null);
  assert.equal(toProfile({ ...EMPTY_ANSWERS, department: 'cse' }), null);
});

test('예시 학생은 1월 2일에 고급형 신청과 서류 보완을 안내받는다', () => {
  const { recommendation } = plan({}, '2027-01-02');
  assert.equal(recommendation?.programId, 'track-advanced');
  assert.deepEqual(recommendation?.steps, [
    // 공지의 마감(12월 31일)은 이미 지나서, 시스템의 마감에만 기대고 있다.
    { stepId: 'apply', name: '신청', startsOn: null, due: '2027-01-04', daysLeft: 2, late: true },
    {
      stepId: 'supplement',
      name: '서류 보완',
      startsOn: '2027-01-06',
      due: '2027-01-08',
      daysLeft: 6,
      late: false,
    },
  ]);
});

test('권장 마감이 지나도 더 늦은 마감을 적은 안내가 있으면 그날까지 알려 준다', () => {
  const applied: Partial<Answers> = { appliedThisTerm: 'advanced' };
  const [step] = plan(applied, '2027-01-09').recommendation!.steps;
  assert.equal(step.due, '2027-01-10');
  assert.equal(step.daysLeft, 1);
  assert.equal(step.late, true);
  assert.equal(plan(applied, '2027-01-11').recommendation, null);
});

test('신청이 끝난 뒤에도 조건이 되는 장학금과 낼 서류를 끝난 것으로 표시해 보여 준다', () => {
  assert.equal(plan({}, '2027-01-04').recommendation!.ended, false);
  for (const today of ['2027-01-05', '2027-01-20', '2027-03-02']) {
    const { programId, steps, ended } = plan({}, today).recommendation!;
    assert.equal(programId, 'track-advanced', today);
    assert.deepEqual(steps.map((step) => step.stepId), ['apply', 'supplement'], today);
    assert.equal(ended, true, today);
  }
  // 아직 신청할 수 있는 초급형이 있으면 그것을 먼저 알린다.
  assert.equal(plan(SECOND_YEAR, '2027-01-10').recommendation!.ended, false);
  // 과목이 모자라면 끝난 장학금이 아니라 가장 가까운 단계를 알린다.
  for (const grade of [3, 4]) {
    const { recommendation, results } = plan({ grade, picks: {} }, '2027-01-20');
    assert.equal(recommendation, null, `${grade}학년`);
    assert.equal(closest(results)!.programId, 'track-intermediate', `${grade}학년`);
  }
});

test('신청이 끝난 뒤 서류 보완이 끝날 때까지는 이미 신청했는지 묻는다', () => {
  const asked = (answers: Partial<Answers>, today: string) => {
    const profile = toProfile({ ...SAMPLE_ANSWERS, ...answers })!;
    return askIfApplied(evaluate(profile, courses, programs), programs, profile, today).map(
      ({ program, next }) => `${program.id} ${next.startsOn ?? '지금'}~${next.due}`,
    );
  };
  assert.deepEqual(asked({}, '2027-01-04'), []);
  // 중급형은 모자라 보이지만, 과목을 덜 골랐을 수도 있으니 함께 묻는다.
  assert.deepEqual(asked({}, '2027-01-05'), [
    'track-advanced 2027-01-06~2027-01-08',
    'track-intermediate 2027-01-06~2027-01-08',
  ]);
  assert.deepEqual(asked({}, '2027-01-10'), [
    'track-advanced 지금~2027-01-10',
    'track-intermediate 지금~2027-01-10',
  ]);
  assert.deepEqual(asked({}, '2027-01-11'), []);
  // 이미 신청했다고 답했거나, 더는 신청할 수 없는 단계면 묻지 않는다.
  assert.deepEqual(asked({ appliedThisTerm: 'advanced' }, '2027-01-05'), []);
  assert.deepEqual(asked({ received: ['advanced'] }, '2027-01-05'), []);
});

/** 중급형은 학년 때문에 확인이 필요하고, 초급형은 충족인 2학년이다. */
const SECOND_YEAR: Partial<Answers> = {
  grade: 2,
  picks: { 'ai-sprint': 'recent', 'computer-algorithm': 'recent', 'data-mining': 'recent', 'intro-ai': 'recent' },
};

test('이미 신청한 장학금이 있으면 초급형이 아니라 그 서류 보완을 먼저 알린다', () => {
  const first = (answers: Partial<Answers>, today: string) => {
    const { recommendation } = plan(answers, today);
    return recommendation && `${recommendation.programId} ${recommendation.steps[0].stepId}`;
  };
  const applied: Partial<Answers> = { ...SECOND_YEAR, appliedThisTerm: 'intermediate' };
  assert.equal(first(applied, '2027-01-06'), 'track-intermediate supplement');
  // 일정이 끝난 뒤에도 초급형을 권하지 않는다.
  assert.equal(first(applied, '2027-01-12'), null);
  // 이수 예정으로 신청했거나 과목을 덜 골라서 모자라 보여도 서류 보완은 알린다.
  assert.equal(first({ ...applied, picks: { 'ai-sprint': 'recent' } }, '2027-01-07'), 'track-intermediate supplement');
});

test('이미 신청한 장학금은 마일스톤 신청이 열려 있어도 먼저 알린다', () => {
  // 과목이 모자라 보이는 4학년이라 마일스톤만 충족인 날이다.
  const applied: Partial<Answers> = { appliedThisTerm: 'advanced', received: ['basic'], picks: {} };
  const { recommendation, results } = plan(applied, '2026-12-30');
  assert.equal(results.find((result) => result.programId === 'milestone')?.status, 'pass');
  assert.equal(recommendation?.programId, 'track-advanced');
});

test('확인이 필요한 장학금이라도 마감이 늦은 초급형보다 먼저 알린다', () => {
  assert.equal(plan(SECOND_YEAR, '2027-01-04').recommendation?.programId, 'track-intermediate');
  assert.equal(plan(SECOND_YEAR, '2027-01-05').recommendation?.programId, 'track-basic');
});

test('이번 학기에 받을 수 없는 단계는 가장 가까운 것으로 권하지 않는다', () => {
  const few: Partial<Answers> = { picks: { 'ai-sprint': 'recent', 'computer-algorithm': 'recent' } };
  assert.equal(closest(plan(few, '2027-01-02').results)?.programId, 'track-intermediate');
  assert.equal(closest(plan({ ...few, received: ['advanced'] }, '2027-01-02').results), null);
});

test('이미 신청했으면 신청이 끝난 뒤에도 서류 보완을 안내한다', () => {
  const { recommendation } = plan({ appliedThisTerm: 'advanced' }, '2027-01-07');
  assert.equal(recommendation?.programId, 'track-advanced');
  assert.deepEqual(recommendation?.steps.map((step) => step.stepId), ['supplement']);
  assert.equal(recommendation?.steps[0].startsOn, null);
});

test('고급형과 중급형이 모두 되면 고급형을 권하고 중급형을 함께 알린다', () => {
  const picks: Answers['picks'] = { ...SAMPLE_ANSWERS.picks, 'computer-algorithm': 'recent' };
  const { recommendation } = plan({ picks }, '2027-01-02');
  assert.equal(recommendation?.programId, 'track-advanced');
  assert.deepEqual(recommendation?.alsoConsider, ['track-intermediate']);
});

test('확인 필요인 고급형보다 충족인 중급형을 먼저 권하되 고급형을 함께 알린다', () => {
  const picks: Answers['picks'] = { ...INTERMEDIATE_PICKS, 'intro-ai': 'recent', 'cloud-pbl': 'winter' };
  const { recommendation } = plan({ picks }, '2027-01-02');
  assert.equal(recommendation?.programId, 'track-intermediate');
  assert.deepEqual(recommendation?.alsoConsider, ['track-advanced']);
});

test('1월 5일 뒤에는 초급형만 남는다', () => {
  const { recommendation } = plan({ picks: { 'intro-ai': 'recent' } }, '2027-01-10');
  assert.equal(recommendation?.programId, 'track-basic');
  assert.equal(recommendation?.steps[0].daysLeft, 7);
});

test('모자라면 과목이 가장 적게 남은 단계를 찾는다', () => {
  const { results } = plan({ picks: { 'intro-ai': 'recent', 'ai-sprint': 'recent', 'computer-network': 'recent' } }, '2027-01-02');
  assert.equal(closest(results)?.programId, 'track-intermediate');
});

test('날짜를 요일까지 맞게 쓴다', () => {
  assert.equal(formatDay('2027-01-04'), '1월 4일(월)');
  assert.equal(formatPeriod('2027-01-06', '2027-01-08'), '1월 6일(수)부터 1월 8일(금)까지');
  assert.equal(formatRange('2027-01-06', '2027-01-08'), '1월 6일~8일');
  assert.equal(formatRange('2027-01-30', '2027-02-02'), '1월 30일~2월 2일');
  assert.equal(formatRange(null, '2027-01-08'), '1월 8일(금)');
  assert.deepEqual([1, 2, 3].map(formatLeft), ['하루', '이틀', '3일']);
});

test('첫 화면의 카드는 일정이 남은 장학금만 보여 주고, 지난 단계는 끝난 것으로 둔다', () => {
  const cards = (today: string | null) =>
    termPrograms(programs, today).map(
      ({ program, steps }) => `${program.id} ${steps.map((step) => Math.max(step.daysLeft, -1)).join(',')}`,
    );
  assert.deepEqual(cards('2026-12-30'), ['track-advanced 1,9', 'track-intermediate 1,9', 'track-basic 18', 'milestone 1']);
  assert.deepEqual(cards('2027-01-02'), ['track-advanced 2,6', 'track-intermediate 2,6', 'track-basic 15']);
  // 신청은 끝났지만 신청한 학생의 서류 보완이 남은 날이다.
  assert.deepEqual(cards('2027-01-06'), ['track-advanced -1,2', 'track-intermediate -1,2', 'track-basic 11']);
  assert.deepEqual(cards('2027-01-12'), ['track-basic 5']);
  // 모두 끝나면 날짜 없이 이름과 금액만 보여 준다.
  assert.deepEqual(cards('2027-01-20'), ['track-advanced ', 'track-intermediate ', 'track-basic ']);
  // 미리 만들어 둔 화면에는 오늘 날짜가 없다.
  assert.deepEqual(cards(null), cards('2027-01-20'));
});

test('달력 파일은 종일 일정이고 한 줄이 75바이트를 넘지 않는다', () => {
  const text = toCalendar(
    [
      {
        id: 'track-advanced-apply',
        title: '고급형 트랙 이수 장학금 신청 마감',
        due: '2027-01-31',
        description: '준비할 서류: 활동계획서, 성적증명서; 공지를 꼭 다시 확인하세요.',
        url: 'https://swcss.pusan.ac.kr/bootcamp/completion',
      },
    ],
    new Date('2027-01-02T03:04:05.678Z'),
  );
  assert.match(text, /^BEGIN:VCALENDAR\r\n/);
  assert.match(text, /\r\nDTSTAMP:20270102T030405Z\r\n/);
  assert.match(text, /\r\nDTSTART;VALUE=DATE:20270131\r\nDTEND;VALUE=DATE:20270201\r\n/);
  for (const line of text.split('\r\n')) assert.ok(Buffer.byteLength(line) <= 75, line);
  const unfolded = text.replaceAll('\r\n ', '');
  assert.ok(unfolded.includes('DESCRIPTION:준비할 서류: 활동계획서\\, 성적증명서\\; 공지를 꼭 다시 확인하세요.'));
});
