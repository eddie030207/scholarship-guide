// 문구를 고쳐도 값이 들어갈 자리와 조사가 깨지지 않는지 본다.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { copy, fill } from '../src/lib/copy.ts';

/** 글마다 값이 들어가는 자리다. 자리 이름을 바꾸면 화면에 값이 나오지 않는다. */
const SLOTS: Record<string, string[]> = {
  'card.due': ['단계'],
  'card.daysLeft': ['남은 날'],
  'card.courses': ['전체', '최근'],
  'year.grade': ['학년'],
  'courses.next': ['과목 수'],
  'result.pass': ['장학금'],
  'result.check': ['장학금'],
  'result.applied': ['장학금'],
  'result.finished': ['장학금'],
  'result.finishedHelp': ['단계', '날짜'],
  'result.met': ['장학금'],
  'result.ended': ['날짜'],
  'result.near': ['장학금'],
  'needed.title': ['모자란 수'],
  'needed.pick': ['과목 목록', '모자란 수'],
  'needed.must': ['과목 목록'],
  'result.go': ['단계'],
  'askApplied.help': ['날짜', '기간'],
  'askApplied.yes': ['단계'],
  'pinned.note': ['날짜'],
  'todo.past': ['단계'],
  'todo.place': ['장소'],
  'todo.count': ['전체'],
  'todo.progress': ['전체', '한 일'],
  'todo.now': ['단계'],
  'todo.later': ['날짜', '단계'],
  'todo.where': ['날짜', '장소'],
  'others.missing': ['모자란 수'],
  'others.endedOn': ['날짜'],
  'why.count': ['근거 수'],
  'why.options': ['과목 종류', '과목 목록'],
  'why.otherPaths': ['방법 수'],
  'why.contact': ['담당', '전화번호', '메일'],
  'reasons.track': ['트랙'],
  'reasons.noTrack': ['트랙 목록', '단계'],
  'reasons.unclearTrack': ['트랙'],
  'reasons.secondMajor': ['트랙'],
  'reasons.model': ['단계', '이수모델', '과목 목록'],
  'reasons.modelMissing': ['단계', '이수모델', '모자란 과목'],
  'reasons.recent': ['전체', '최근'],
  'reasons.recentMissing': ['전체', '최근', '모자란 수'],
  'reasons.winter': ['과목 목록', '학기'],
  'reasons.unclear': ['과목', '트랙', '과목 종류'],
  'reasons.guideOnly': ['과목'],
  'reasons.basicWhileApplied': ['단계'],
  'reasons.received': ['단계'],
  'reasons.oncePerTerm': ['단계'],
  'ask.reading': ['공지 수'],
  'ask.badLength': ['최대'],
  'sample.note': ['날짜', '학년', '과목 수'],
  'footer.notice': ['날짜'],
  'footer.sources': ['문서 수'],
  'calendar.title': ['장학금', '단계'],
  'calendar.description': ['서류 목록'],
  'words.must': ['과목'],
  'words.missing': ['과목 종류', '조건', '모자란 수'],
};

test('값이 들어가는 자리가 코드와 맞는다', () => {
  for (const [section, texts] of Object.entries(copy)) {
    for (const [name, text] of Object.entries(texts as Record<string, string>)) {
      const slots = [...text.matchAll(/\{([^}]+)\}/g)].map(([, slot]) => slot);
      // 순서는 바꿔도 되고, 한 자리를 빼거나 두 번 써도 된다.
      const unknown = slots.filter((slot) => !SLOTS[`${section}.${name}`]?.includes(slot));
      assert.deepEqual(unknown, [], `${section}.${name}에 모르는 자리가 있습니다.`);
    }
  }
});

test('조사를 앞말의 받침에 맞춘다', () => {
  const say = (text: string, word: string | number) => fill(text, { 말: word });
  assert.equal(say('{말}을 신청해요', '고급형 장학금'), '고급형 장학금을 신청해요');
  assert.equal(say('{말}을 신청해요', '초급형 이수'), '초급형 이수를 신청해요');
  assert.equal(say('{말}는 끝났어요.', '서류 보완'), '서류 보완은 끝났어요.');
  assert.equal(say('{말}이에요.', '2027.01.02'), '2027.01.02예요.');
  assert.equal(say('{말}이 모자라요.', '고급 교과형 2과목'), '고급 교과형 2과목이 모자라요.');
  assert.equal(say('{말}으로 인정돼요', '딥러닝 PBL'), '딥러닝 PBL로 인정돼요');
  assert.equal(say('{말}가 있어요', '클라우드 AI PBL(겨울)'), '클라우드 AI PBL(겨울)이 있어요');
  // 조사가 아닌 글자는 그대로 둔다.
  assert.equal(say('{말}이상 들었어요', 3), '3이상 들었어요');
  assert.equal(say('{말}에서 내요.', '구글 폼'), '구글 폼에서 내요.');
});
