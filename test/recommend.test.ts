import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { EMPTY_ANSWERS, SAMPLE_ANSWERS, toProfile, type Answers } from '../src/lib/answers.ts';
import { toCalendar } from '../src/lib/calendar.ts';
import { evaluate } from '../src/lib/eligibility.ts';
import { formatDay, formatPeriod } from '../src/lib/format.ts';
import { closest, recommend } from '../src/lib/recommend.ts';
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

test('학과나 학년을 고르지 않으면 계산하지 않는다', () => {
  assert.equal(toProfile(EMPTY_ANSWERS), null);
  assert.equal(toProfile({ ...EMPTY_ANSWERS, department: 'cse' }), null);
});

test('예시 학생은 1월 2일에 고급형 신청과 서류 보완을 안내받는다', () => {
  const { recommendation } = plan({}, '2027-01-02');
  assert.equal(recommendation?.programId, 'track-advanced');
  assert.deepEqual(recommendation?.steps, [
    { stepId: 'apply', name: '신청', startsOn: null, due: '2027-01-04', daysLeft: 2, late: false },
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

test('신청이 끝난 뒤에는 그 장학금을 권하지 않는다', () => {
  assert.equal(plan({}, '2027-01-05').recommendation, null);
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
