/** 트랙을 신청할 수 있는 단위로만 나눈 학과 구분이다. */
export type Department = 'cse' | 'design' | 'ie' | 'other';
export type Level = 'basic' | 'intermediate' | 'advanced';
export type Season = 'spring' | 'summer' | 'fall' | 'winter';
export type Enrollment = 'enrolled' | 'leave' | 'deferred' | 'graduated';
export type Slot =
  | 'beginner'
  | 'intermediate'
  | 'advanced'
  | 'intermediateImmersion'
  | 'advancedImmersion';

/** pass는 충족, check는 확인 필요, fail은 미달이다. */
export type Status = 'pass' | 'check' | 'fail';
export type PeriodState = 'upcoming' | 'open' | 'closed';

/** year는 학년도다. 2026학년도 겨울계절학기는 2027년 1월에 끝나도 2026이다. */
export interface Term {
  year: number;
  season: Season;
}

export interface TakenCourse extends Term {
  courseId: string;
}

export interface Profile {
  department: Department;
  secondMajor: Department | null;
  grade: number;
  enrollment: Enrollment;
  courses: TakenCourse[];
  /** 이미 이수 인정이나 장학금을 받은 단계다. */
  received: Level[];
  /** 이번 학기에 이미 신청한 장학금 단계다. */
  appliedThisTerm: 'intermediate' | 'advanced' | null;
}

export interface Track {
  id: string;
  name: string;
  departments: Department[];
  courses: Record<Slot, string[]>;
  pblCourses: string[];
}

export interface Model {
  id: string;
  name: string;
  needs: Partial<Record<Slot, number>>;
  mustInclude?: string[];
  needsPbl?: boolean;
}

/** 안내마다 대상인지가 달라서 충족으로 단정하지 않는 전공이다. */
export interface UnclearDepartment {
  department: Department;
  trackIds: string[];
  conflictId: string;
}

/** 안내마다 인정 범위가 달라서 충족으로 단정하지 않는 과목이다. */
export interface UnclearCourse {
  courseId: string;
  slot: Slot;
  trackIds: string[];
  conflictId: string;
}

/** 시스템의 이수 가이드만 필수라고 적은 과목이다. 없으면 충족으로 단정하지 않는다. */
export interface GuideOnlyCourse {
  courseId: string;
  modelId: string;
  trackIds: string[];
  conflictId: string;
}

export interface CourseInfo {
  id: string;
  name: string;
  kind: 'regular' | 'immersion';
}

export interface CourseData {
  checkedAt: string;
  sourceId: string;
  departments: { id: Department; name: string }[];
  tracks: Track[];
  unclearDepartments: UnclearDepartment[];
  unclear: UnclearCourse[];
  guideOnly: GuideOnlyCourse[];
  models: Record<Level, Model[]>;
  courses: CourseInfo[];
}

export interface Source {
  id: string;
  kind: 'notice' | 'system' | 'document' | 'guideline';
  title: string;
  postedAt?: string;
  note?: string;
  url: string;
  /** 사람이 보는 화면과 원문을 받는 주소가 다르면 적는다. */
  checkUrl?: string;
  check: 'html' | 'system' | 'manual';
  pageId?: number;
}

export interface Evidence {
  sourceId: string;
  quote: string;
  /** 한 단계에만 해당하는 근거면 그 단계다. */
  level?: Level;
}

export interface Rule {
  title: string;
  /** 이 규칙 때문에 안 될 때 결과 한 줄에 쓰는 까닭이다. */
  short?: string;
  evidence: Evidence[];
  /** 어느 안내에도 답이 없는 규칙이면 true다. */
  noSource?: boolean;
}

export interface Conflict {
  id: string;
  title: string;
  /** quote는 원문이 그대로인지 확인할 때 쓰는 문장이다. */
  sides: { sourceId: string; says: string; quote?: string }[];
  advice: string;
}

export interface Period {
  sourceId: string;
  start?: string;
  end: string;
  quote?: string;
  /** 문장이 아니라 시스템의 날짜 칸에서 읽은 값이면 true다. */
  fromField?: boolean;
  note?: string;
}

export interface Step {
  id: string;
  name: string;
  /** 안내가 엇갈려도 늦지 않는 권장 마감이다. 화면의 남은 날짜와 달력은 이 날짜를 쓴다. */
  safeBy: string;
  /** 권장 마감이 지난 뒤에 보여 줄 말이다. 없으면 일반적인 말을 쓴다. */
  lateNote?: string;
  /** 신청하거나 서류를 내는 곳이다. 첫 번째를 대표로 쓴다. */
  places: { name: string; url: string; sourceId: string }[];
  periods: Period[];
  documentIds: string[];
  conflictId?: string;
}

export interface DocumentItem {
  id: string;
  name: string;
  how: string;
  url?: string;
  /** 링크에 쓰는 말이다. */
  urlName?: string;
  evidence: Evidence[];
}

export interface Contact {
  id: string;
  name: string;
  phone: string;
  email: string;
  trackIds: string[];
  sourceId: string;
  quote: string;
}

export interface Program {
  id: string;
  level: Level | null;
  name: string;
  /** 제목처럼 자리가 좁은 곳에 쓰는 이름이다. */
  shortName: string;
  /** how는 누구에게 어떻게 주는지를 한 문장으로 적은 말이다. */
  amount: { text: string; note: string; how: string; evidence: Evidence[] };
  steps: Step[];
  conflictIds: string[];
}

export interface ProgramData {
  checkedAt: string;
  round: Term & { name: string };
  recentRule: { fromYear: number; ratio: number; immersionWeight: number };
  contacts: Contact[];
  rules: Record<string, Rule>;
  conflicts: Conflict[];
  documents: DocumentItem[];
  programs: Program[];
}

export interface Missing {
  slot: Slot;
  count: number;
  /** 모자란 과목 중 반드시 들어야 하는 과목이다. */
  must: string[];
  /** 교과형 PBL로 채워야 하면 true다. */
  needsPbl: boolean;
  /** 아직 듣지 않은 과목 중 이 칸을 채울 수 있는 과목이다. */
  options: string[];
}

/** 한 트랙의 이수모델 하나를 따라간 결과다. */
export interface Path {
  trackId: string;
  modelId: string;
  picked: string[];
  missing: Missing[];
  /** 몰입형을 3과목으로 센 값이다. */
  recent: number;
  total: number;
}

export interface Finding {
  ruleId: string;
  status: Status;
  message: string;
  conflictId?: string;
}

export interface ProgramResult {
  programId: string;
  status: Status;
  findings: Finding[];
  best: Path | null;
  alternatives: Path[];
  contactId: string;
}

export interface StepView {
  step: Step;
  /** 안내마다 상태가 다르면 mixed다. */
  state: PeriodState | 'mixed';
  periods: (Period & { state: PeriodState; daysLeft: number })[];
}
