// 공지를 읽고 미리 답을 정해 둔 정답표다. 계산 코드가 이 답과 같은지 확인한다.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { copy, fill } from '../src/lib/copy.ts';
import { evaluate, viewSteps } from '../src/lib/eligibility.ts';
import type { CourseData, Profile, ProgramData, Season, Status, TakenCourse } from '../src/lib/types.ts';

const read = (name: string) =>
  JSON.parse(readFileSync(new URL(`../data/${name}`, import.meta.url), 'utf8'));
const courses: CourseData = read('courses.json');
const programs: ProgramData = read('programs.json');

const SEASON_OF: Record<string, Season> = { '1': 'spring', 여름: 'summer', '2': 'fall', 겨울: 'winter' };

/** "인공지능개론@2026-2" 꼴을 수강 기록으로 바꾼다. */
function took(...items: string[]): TakenCourse[] {
  return items.map((item) => {
    const [name, term] = item.split('@');
    const [year, season] = term.split('-');
    const course = courses.courses.find((candidate) => candidate.name === name);
    assert.ok(course, `과목표에 없는 이름입니다: ${name}`);
    return { courseId: course.id, year: Number(year), season: SEASON_OF[season] };
  });
}

function student(changes: Partial<Profile>): Profile {
  return {
    department: 'cse',
    secondMajor: null,
    grade: 4,
    enrollment: 'enrolled',
    courses: [],
    received: [],
    appliedThisTerm: null,
    ...changes,
  };
}

const ADVANCED_5 = took(
  '인공지능개론@2025-2',
  '컴퓨터알고리즘@2025-1',
  '컴퓨터네트워크@2025-2',
  'AI 스프린트 PBL@2026-여름',
  '임베디드시스템설계및실험@2026-2',
  '클라우드컴퓨팅@2026-1',
  '지능형IoT플랫폼@2026-2',
);
const GENERATIVE_5 = took(
  '인공지능개론@2026-1',
  'AI 스프린트 PBL@2026-여름',
  '시각컴퓨팅@2026-1',
  '강화학습개론@2026-1',
  '그래프데이터분석@2026-2',
  '생성모델@2026-2',
  '자연어처리@2026-2',
);
const INTERMEDIATE_1 = took('AI 스프린트 PBL@2026-여름', '컴퓨터알고리즘@2026-1', '컴퓨터네트워크@2025-2');

interface Answer {
  name: string;
  profile: Partial<Profile>;
  program: string;
  status: Status;
  /** 판정을 가른 규칙이다. */
  rule: string;
  ruleStatus?: Status;
  conflict?: string;
  track?: string;
  /** 결과에 꼭 들어 있어야 하는 말이다. 문구는 바뀔 수 있으므로 화면과 같은 글에 값을 넣어 만든다. */
  says?: string;
}

const { reasons, words } = copy;
const enough = (total: number, recent: number) => fill(reasons.recent, { 전체: total, 최근: recent });
const short = (total: number, recent: number, missing: number) =>
  fill(reasons.recentMissing, { 전체: total, 최근: recent, '모자란 수': missing });

const ANSWERS: Answer[] = [
  {
    name: '고급형 이수모델 5를 채우고 7과목 중 4과목이 2026년이면 충족이다',
    profile: { courses: ADVANCED_5 },
    program: 'track-advanced',
    status: 'pass',
    rule: 'recent-half',
    track: 'cloud',
    says: enough(7, 4),
  },
  {
    name: '고급형을 채워도 7과목 중 3과목만 2026년이면 미달이다',
    profile: {
      courses: [
        ...ADVANCED_5.filter((course) => course.courseId !== 'cloud-computing'),
        ...took('클라우드컴퓨팅@2025-1'),
      ],
    },
    program: 'track-advanced',
    status: 'fail',
    rule: 'recent-half',
    says: short(7, 3, 1),
  },
  {
    name: '컴퓨터알고리즘이 없으면 이수 가이드가 그것을 요구하지 않는 피지컬 AI 트랙을 권한다',
    profile: { courses: took('AI 스프린트 PBL@2026-여름', '머신러닝@2026-1', '컴퓨터네트워크@2026-1') },
    program: 'track-intermediate',
    status: 'pass',
    rule: 'model',
    track: 'physical',
  },
  {
    name: '생성형 AI 고급형 이수모델 5에 캡스톤디자인이 없으면 이수 가이드와 달라서 확인이 필요하다',
    profile: { courses: GENERATIVE_5 },
    program: 'track-advanced',
    status: 'check',
    rule: 'guide-only',
    conflict: 'advanced-pbl',
    track: 'generative',
  },
  {
    name: '캡스톤디자인까지 들었으면 그것을 넣은 조합으로 충족이 된다',
    profile: { courses: [...GENERATIVE_5, ...took('캡스톤디자인@2025-2')] },
    program: 'track-advanced',
    status: 'pass',
    rule: 'model',
    track: 'generative',
    says: '캡스톤디자인',
  },
  {
    name: '중급형은 3과목 중 2과목이 2026년이면 충족이다',
    profile: { grade: 3, courses: INTERMEDIATE_1 },
    program: 'track-intermediate',
    status: 'pass',
    rule: 'recent-half',
    says: enough(3, 2),
  },
  {
    name: '중급형은 3과목 중 1과목만 2026년이면 미달이다',
    profile: {
      courses: took('AI 스프린트 PBL@2026-여름', '컴퓨터알고리즘@2025-1', '컴퓨터네트워크@2025-2'),
    },
    program: 'track-intermediate',
    status: 'fail',
    rule: 'recent-half',
    says: short(3, 1, 1),
  },
  {
    name: '과목을 더 들었으면 2026년 과목이 많은 쪽으로 골라서 계산한다',
    profile: {
      // 컴퓨터네트워크는 클라우드와 피지컬에만 있어서 다른 트랙으로는 채워지지 않는다.
      courses: took(
        '컴퓨터알고리즘@2025-1',
        '머신러닝@2025-1',
        '컴퓨터네트워크@2026-1',
        'AI 스프린트 PBL@2026-여름',
      ),
    },
    program: 'track-intermediate',
    status: 'pass',
    rule: 'recent-half',
    track: 'cloud',
    says: enough(3, 2),
  },
  {
    name: '중급 과목을 3개 들어도 AI 스프린트 PBL이 없으면 미달이다',
    profile: { courses: took('컴퓨터알고리즘@2026-1', '컴퓨터네트워크@2026-2', '머신러닝@2026-1') },
    program: 'track-intermediate',
    status: 'fail',
    rule: 'model',
    says: fill(words.must, { 과목: 'AI 스프린트 PBL' }),
  },
  {
    name: '몰입형은 3과목으로 세지만 나머지가 모두 2025년이면 7과목 중 3과목이라 미달이다',
    profile: {
      courses: took(
        '인공지능개론@2025-2',
        '컴퓨터알고리즘@2025-1',
        '컴퓨터네트워크@2025-2',
        '머신러닝@2025-1',
        '클라우드 AI PBL@2026-여름',
      ),
    },
    program: 'track-advanced',
    status: 'fail',
    rule: 'recent-half',
    says: `${short(7, 3, 1)} ${reasons.immersion}`,
  },
  {
    name: '몰입형에 2026년 과목이 하나 더 있으면 7과목 중 4과목이라 충족이다',
    profile: {
      courses: took(
        '인공지능개론@2025-2',
        '컴퓨터알고리즘@2025-1',
        '컴퓨터네트워크@2025-2',
        '머신러닝@2026-1',
        '클라우드 AI PBL@2026-여름',
      ),
    },
    program: 'track-advanced',
    status: 'pass',
    rule: 'recent-half',
    says: enough(7, 4),
  },
  {
    name: '컴퓨터공학 학생도 딥러닝 PBL 하나로 융합 AI 중급형을 충족한다',
    profile: { grade: 3, courses: took('딥러닝 PBL@2026-여름') },
    program: 'track-intermediate',
    status: 'pass',
    rule: 'model',
    track: 'fusion',
  },
  {
    name: '딥러닝 PBL을 다른 트랙의 고급형에 쓰면 확인 필요다',
    profile: {
      courses: took('인공지능개론@2025-2', '딥러닝 PBL@2026-여름', '클라우드 AI PBL@2026-여름'),
    },
    program: 'track-advanced',
    status: 'check',
    rule: 'unclear-course',
    conflict: 'mid-immersion',
  },
  {
    name: '겨울계절학기 과목이 있어야 채워지면 확인 필요다',
    profile: {
      courses: took(
        '인공지능개론@2026-2',
        '컴퓨터알고리즘@2026-1',
        '머신러닝@2026-1',
        '데이터마이닝@2026-2',
        '생성형 AI PBL@2026-겨울',
      ),
    },
    program: 'track-advanced',
    status: 'check',
    rule: 'round-basis',
    track: 'generative',
  },
  {
    name: '중급형을 받은 학생은 고급형을 이어서 받을 수 있다',
    profile: { courses: ADVANCED_5, received: ['intermediate'] },
    program: 'track-advanced',
    status: 'pass',
    rule: 'model',
  },
  {
    name: '중급형을 이미 받았으면 중급형은 다시 받을 수 없다',
    profile: { courses: INTERMEDIATE_1, received: ['intermediate'] },
    program: 'track-intermediate',
    status: 'fail',
    rule: 'same-level',
  },
  {
    name: '고급형을 먼저 받았으면 중급형은 받을 수 없다',
    profile: { courses: INTERMEDIATE_1, received: ['advanced'] },
    program: 'track-intermediate',
    status: 'fail',
    rule: 'same-level',
    says: reasons.advancedFirst,
  },
  {
    name: '중급형을 이미 받았으면 초급형은 신청할 수 없다',
    profile: { courses: took('인공지능개론@2026-2'), received: ['intermediate'] },
    program: 'track-basic',
    status: 'fail',
    rule: 'basic-after-higher',
  },
  {
    name: '이번 학기에 중급형을 신청했으면 고급형은 신청할 수 없다',
    profile: { courses: ADVANCED_5, appliedThisTerm: 'intermediate' },
    program: 'track-advanced',
    status: 'fail',
    rule: 'once-per-term',
  },
  {
    name: '이미 신청한 단계는 서류 보완만 안내한다',
    profile: { courses: ADVANCED_5, appliedThisTerm: 'advanced' },
    program: 'track-advanced',
    status: 'pass',
    rule: 'already-applied',
    says: reasons.applied,
  },
  {
    name: '휴학생은 국가 지침 때문에 확인 필요다',
    profile: { grade: 3, courses: INTERMEDIATE_1, enrollment: 'leave' },
    program: 'track-intermediate',
    status: 'check',
    rule: 'enrollment',
  },
  {
    name: '2학년은 학년 조건이 안내마다 달라 확인 필요다',
    profile: { grade: 2, courses: INTERMEDIATE_1 },
    program: 'track-intermediate',
    status: 'check',
    rule: 'grade-track',
    conflict: 'grade-limit',
  },
  {
    name: '그 밖의 학과에는 고급형이 없다',
    profile: { department: 'other', courses: took('AI활용지역사회문제해결@2026-1') },
    program: 'track-advanced',
    status: 'fail',
    rule: 'department-track',
    says: fill(reasons.noTrack, { '트랙 목록': '융합 AI', 단계: words.advanced }),
  },
  {
    name: '그 밖의 학과는 AI활용지역사회문제해결로 초급형을 충족한다',
    profile: { department: 'other', grade: 2, courses: took('AI활용지역사회문제해결@2026-1') },
    program: 'track-basic',
    status: 'pass',
    rule: 'basic-year',
    track: 'fusion',
  },
  {
    name: '그 밖의 학과가 데이터마이닝만 들었으면 초급형은 확인 필요다',
    profile: { department: 'other', grade: 2, courses: took('데이터마이닝@2026-1') },
    program: 'track-basic',
    status: 'check',
    rule: 'unclear-course',
    conflict: 'fusion-basic-course',
  },
  {
    name: '2025년에 들은 과목만으로는 초급형이 인정되지 않는다',
    profile: { courses: took('인공지능개론@2025-2') },
    program: 'track-basic',
    status: 'fail',
    rule: 'basic-year',
    says: reasons.basicYearMissing,
  },
  {
    name: '재수강했으면 나중에 들은 연도로 계산한다',
    profile: { courses: took('인공지능개론@2024-2', '인공지능개론@2026-2') },
    program: 'track-basic',
    status: 'pass',
    rule: 'basic-year',
  },
  {
    name: '산업공학과는 산업 AI 이수모델 5로 고급형을 충족한다',
    profile: {
      department: 'ie',
      courses: took(
        '산업데이터과학@2025-2',
        '제조공학@2025-1',
        '생산운영관리@2026-1',
        '품질경영@2025-2',
        '스마트제조@2026-1',
        '딥러닝@2026-1',
        '공급사슬관리@2026-2',
      ),
    },
    program: 'track-advanced',
    status: 'pass',
    rule: 'model',
    track: 'industrial',
  },
  {
    name: '고급형 이수모델 5는 과목 수가 차도 교과형 PBL이 없으면 미달이다',
    profile: {
      courses: took(
        '인공지능개론@2026-2',
        '컴퓨터알고리즘@2026-1',
        '머신러닝@2026-1',
        '데이터마이닝@2026-2',
        '그래프데이터분석@2026-2',
        '생성모델@2026-1',
        '자연어처리@2026-1',
      ),
    },
    program: 'track-advanced',
    status: 'fail',
    rule: 'model',
    track: 'generative',
    says: words.pbl,
  },
  {
    name: '서로 다른 트랙의 과목은 합쳐서 세지 않는다',
    profile: { courses: took('AI 스프린트 PBL@2026-여름', '컴퓨터네트워크@2026-2', '정보보안@2026-1') },
    program: 'track-intermediate',
    status: 'fail',
    rule: 'model',
    says: fill(words.missing, { '과목 종류': words.intermediateSlot, 조건: '', '모자란 수': 1 }),
  },
  {
    name: '디자인테크놀로지전공은 정보컴퓨터공학부 트랙의 대상인지가 안내마다 달라 확인 필요다',
    profile: { department: 'design', courses: ADVANCED_5 },
    program: 'track-advanced',
    status: 'check',
    rule: 'department-track',
    conflict: 'design-major',
    track: 'cloud',
    says: fill(reasons.unclearTrack, { 트랙: '클라우드 AI' }),
  },
  {
    name: '디자인테크놀로지전공도 융합 AI 트랙은 충족이다',
    profile: { department: 'design', courses: took('딥러닝 PBL@2026-여름') },
    program: 'track-intermediate',
    status: 'pass',
    rule: 'department-track',
    track: 'fusion',
  },
  {
    name: '복수전공 학과로만 되는 트랙은 확인 필요다',
    profile: { department: 'other', secondMajor: 'cse', courses: INTERMEDIATE_1 },
    program: 'track-intermediate',
    status: 'check',
    rule: 'second-major',
  },
  {
    name: '마일스톤은 4학년 이수 예정자면 충족이다',
    profile: { courses: ADVANCED_5 },
    program: 'milestone',
    status: 'pass',
    rule: 'milestone-member',
  },
  {
    name: '마일스톤은 3학년이면 미달이다',
    profile: { grade: 3, courses: ADVANCED_5 },
    program: 'milestone',
    status: 'fail',
    rule: 'milestone-grade',
  },
  {
    name: '마일스톤은 4학년이라도 휴학 중이면 미달이다',
    profile: { courses: ADVANCED_5, enrollment: 'leave' },
    program: 'milestone',
    status: 'fail',
    rule: 'milestone-grade',
  },
  {
    name: '마일스톤은 이수 예정자인지 알 수 없으면 확인 필요다',
    profile: {},
    program: 'milestone',
    status: 'check',
    rule: 'milestone-member',
  },
];

for (const answer of ANSWERS) {
  test(answer.name, () => {
    const result = evaluate(student(answer.profile), courses, programs).find(
      (item) => item.programId === answer.program,
    )!;
    const messages = result.findings.map((finding) => `[${finding.status}] ${finding.message}`).join('\n');
    assert.equal(result.status, answer.status, messages);

    const finding = result.findings.find((item) => item.ruleId === answer.rule);
    assert.ok(finding, `${answer.rule} 규칙이 결과에 없습니다.\n${messages}`);
    assert.equal(finding.status, answer.ruleStatus ?? answer.status, messages);
    if (answer.conflict) assert.equal(finding.conflictId, answer.conflict);
    if (answer.track) assert.equal(result.best?.trackId, answer.track);
    if (answer.says) assert.ok(finding.message.includes(answer.says), finding.message);
  });
}

const SCHEDULE: [string, string, string, string][] = [
  ['2026-12-20', 'track-advanced', 'apply', 'open'],
  ['2027-01-02', 'track-advanced', 'apply', 'mixed'],
  ['2027-01-05', 'track-advanced', 'apply', 'closed'],
  ['2027-01-05', 'track-advanced', 'supplement', 'upcoming'],
  ['2027-01-08', 'track-intermediate', 'supplement', 'open'],
  ['2027-01-10', 'track-intermediate', 'supplement', 'mixed'],
  ['2027-01-11', 'track-intermediate', 'supplement', 'closed'],
  ['2027-01-17', 'track-basic', 'apply', 'open'],
  ['2027-01-18', 'track-basic', 'apply', 'closed'],
  ['2027-01-01', 'milestone', 'apply', 'closed'],
];

for (const [today, programId, stepId, expected] of SCHEDULE) {
  test(`${today}에 ${programId}의 ${stepId} 단계는 ${expected}다`, () => {
    const program = programs.programs.find((item) => item.id === programId)!;
    const view = viewSteps(program, today).find((item) => item.step.id === stepId)!;
    assert.equal(view.state, expected);
  });
}

test('남은 날짜는 마감 당일이 0일이다', () => {
  const basic = programs.programs.find((item) => item.id === 'track-basic')!;
  assert.equal(viewSteps(basic, '2027-01-17')[0].periods[0].daysLeft, 0);
  assert.equal(viewSteps(basic, '2027-01-10')[0].periods[0].daysLeft, 7);
});
