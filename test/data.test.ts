// 데이터 파일을 손으로 고칠 때 생기는 실수를 잡는다.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import type { CourseData, ProgramData, Source } from '../src/lib/types.ts';

const text = (name: string) => readFileSync(new URL(`../data/${name}`, import.meta.url), 'utf8');
const courses: CourseData = JSON.parse(text('courses.json'));
const programs: ProgramData = JSON.parse(text('programs.json'));
const sources: Source[] = JSON.parse(text('sources.json')).sources;
const { passages } = JSON.parse(text('passages.json'));

const courseIds = new Set(courses.courses.map((course) => course.id));
const sourceIds = new Set(sources.map((source) => source.id));
const conflictIds = new Set(programs.conflicts.map((conflict) => conflict.id));
const documentIds = new Set(programs.documents.map((document) => document.id));

/** 데이터 안에서 key라는 이름의 값을 모두 모은다. */
function collect(value: unknown, key: string, found: unknown[] = []): unknown[] {
  if (Array.isArray(value)) {
    for (const item of value) collect(item, key, found);
  } else if (value && typeof value === 'object') {
    for (const [name, item] of Object.entries(value)) {
      if (name === key) found.push(item);
      collect(item, key, found);
    }
  }
  return found;
}

test('트랙에 적힌 과목은 모두 과목표에 있고, 한 트랙에서 한 칸에만 들어간다', () => {
  for (const track of courses.tracks) {
    const placed = [
      ...Object.values(track.courses).flat(),
      ...courses.unclear.filter((item) => item.trackIds.includes(track.id)).map((item) => item.courseId),
    ];
    for (const id of placed) assert.ok(courseIds.has(id), `${track.name}: ${id}`);
    assert.equal(new Set(placed).size, placed.length, `${track.name}에 겹친 과목이 있습니다.`);
    for (const id of track.pblCourses) {
      const regular = [...track.courses.intermediate, ...track.courses.advanced];
      assert.ok(regular.includes(id), `${track.name}의 교과형 PBL ${id}`);
    }
  }
});

test('과목표의 모든 과목은 어느 트랙에든 쓰인다', () => {
  const used = new Set(courses.tracks.flatMap((track) => Object.values(track.courses).flat()));
  for (const course of courses.courses) assert.ok(used.has(course.id), course.name);
});

test('모든 근거는 출처 목록에 있는 문서를 가리킨다', () => {
  for (const id of [...collect(programs, 'sourceId'), ...collect(passages, 'sourceId'), courses.sourceId]) {
    assert.ok(sourceIds.has(id as string), String(id));
  }
});

test('모든 규칙에는 근거 문장이 있거나 근거가 없다고 적혀 있다', () => {
  for (const [id, rule] of Object.entries(programs.rules)) {
    assert.equal(rule.evidence.length === 0, rule.noSource === true, id);
  }
});

test('충돌과 서류 번호가 모두 실제로 있다', () => {
  const used = [
    ...collect(programs, 'conflictId'),
    ...collect(programs, 'conflictIds').flat(),
    ...courses.unclear.map((item) => item.conflictId),
    ...courses.unclearDepartments.map((item) => item.conflictId),
  ];
  for (const id of used) assert.ok(conflictIds.has(id as string), String(id));
  for (const id of collect(programs, 'documentIds').flat()) assert.ok(documentIds.has(id as string), String(id));
  for (const conflict of programs.conflicts) assert.ok(conflict.sides.length >= 2, conflict.id);
});

test('권장 마감은 안내에 적힌 마지막 날보다 늦지 않다', () => {
  for (const program of programs.programs) {
    for (const step of program.steps) {
      assert.ok(
        step.periods.some((period) => step.safeBy <= period.end),
        `${program.id} ${step.id}`,
      );
      assert.ok(step.places.length > 0, `${program.id} ${step.id}에 내는 곳이 없습니다.`);
    }
  }
});

test('화면에 나가는 글에 쓰지 않기로 한 문자가 없다', () => {
  for (const name of ['courses.json', 'passages.json', 'programs.json', 'sources.json']) {
    assert.doesNotMatch(text(name), /[\u00b7\u2014]/, name);
  }
});
