import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { answerQuestion, type Ai, type Chat, type ChatMessage } from '../src/lib/answer.ts';
import { createAi, readSettings } from '../src/lib/chat.ts';
import { buildKnowledge } from '../src/lib/knowledge.ts';
import { readLines } from '../src/lib/lines.ts';
import { maskPersonal } from '../src/lib/mask.ts';
import { createSearch } from '../src/lib/search.ts';

const read = (path: string) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'));
const knowledge = buildKnowledge(
  read('data/passages.json').passages,
  read('data/programs.json'),
  read('data/sources.json').sources,
);
const search = createSearch(knowledge, read('data/aliases.json'));
const ask = (question: string, ai: Ai | null) => answerQuestion(question, knowledge, search, ai);

interface Question {
  q: string;
  expect?: string[];
}
const questions: Question[] = read('test/questions.json');
const answerable = questions.filter((question) => question.expect);

/** 기대한 문단 중 하나라도 limit위 안에 나온 질문의 비율이다. */
const foundWithin = (limit: number) =>
  answerable.filter(({ q, expect }) => search(q, limit).some((hit) => expect!.includes(hit.item.id))).length /
  answerable.length;

test('답이 있는 질문은 모두 AI가 읽는 6위 안에, 95% 이상이 3위 안에 알맞은 공지가 나온다', () => {
  assert.equal(foundWithin(6), 1);
  assert.ok(foundWithin(3) >= 0.95, String(foundWithin(3)));
});

const QUESTION = '마일스톤 장학금 금액은 어떻게 되나요?';
const noPick: Chat = async () => '{"picks": []}';
const reply =
  (answer: string, cites: number[]): Chat =>
  async () =>
    JSON.stringify({ answerable: true, answer, cites });

test('근거 번호가 맞고 숫자가 근거에 있으면 답을 내보낸다', async () => {
  const write = reply('공지에는 S등급 50만 원, A등급 300,000원으로 되어 있습니다.', [1]);
  const result = await ask(QUESTION, { pick: noPick, write });
  assert.equal(result.kind, 'answer');
  assert.equal(result.passages[0].id, 'milestone-amount');
});

test('근거에 없는 숫자가 있으면 답을 버리고 공지만 보여 준다', async () => {
  const result = await ask(QUESTION, { pick: noPick, write: reply('S등급은 70만 원입니다.', [1]) });
  assert.equal(result.kind, 'passages');
  assert.equal(result.text, null);
});

test('근거 번호가 없거나 목록에 없는 번호면 답을 버린다', async () => {
  for (const cites of [[], [99], [0]]) {
    // 숫자가 없는 답도 근거 번호가 없으면 버린다.
    for (const text of ['S등급은 50만 원입니다.', '공지에 적힌 대로 받습니다.']) {
      const result = await ask(QUESTION, { pick: noPick, write: reply(text, cites) });
      assert.equal(result.kind, 'passages');
    }
  }
});

test('어긋나는 안내가 있는 문단을 근거로 쓰면 AI가 말하지 않아도 충돌을 함께 보여 준다', async () => {
  const write = reply('신청은 2026년 12월 31일까지입니다.', [1]);
  const result = await ask('중급형 신청 언제까지야?', { pick: noPick, write });
  assert.equal(result.kind, 'answer');
  assert.equal(result.passages[0].id, 'apply-period');
  assert.ok(result.passages.some((item) => item.id === 'conflict-apply-deadline'));
});

test('AI가 꺼져 있어도 서류 보완을 물으면 서류 보완 기한이 다르다고 보여 준다', async () => {
  for (const question of ['서류 보완 언제까지야?', '보완 서류 며칠까지 내요?']) {
    const { passages } = await ask(question, null);
    assert.ok(passages.some((item) => item.id === 'conflict-supplement-deadline'), question);
  }
});

test('양쪽 날짜를 맞게 말한 답은 충돌 문단의 번호를 빠뜨려도 버리지 않는다', async () => {
  const text = '안내마다 달라요. 공지에는 2026년 12월 31일까지, 시스템에는 2027년 1월 4일까지로 되어 있습니다.';
  const result = await ask('중급형 신청 언제까지야?', { pick: noPick, write: reply(text, [1]) });
  assert.equal(result.text, text);
});

test('충돌이 없는 내용에 붙은 "안내마다 다릅니다"는 지운다', async () => {
  const write = reply('안내마다 달라요. S등급은 50만 원입니다.', [1]);
  assert.equal((await ask(QUESTION, { pick: noPick, write })).text, 'S등급은 50만 원입니다.');
});

test('AI가 제목으로 고른 문단을 낱말로 찾은 문단보다 먼저 쓴다', async () => {
  const wanted = knowledge.findIndex((item) => item.id === 'two-milestones') + 1;
  const pick: Chat = async () => JSON.stringify({ picks: [wanted, 999, 'x'] });
  const write = reply('소속 사업단의 신청 창에 내야 합니다.', [1]);
  const result = await ask('증빙 아무 창에나 내도 됨?', { pick, write });
  assert.equal(result.kind, 'answer');
  assert.equal(result.passages[0].id, 'two-milestones');
});

test('고르는 AI가 실패해도 낱말로 찾은 문단으로 답한다', async () => {
  const pick: Chat = async () => Promise.reject(new Error('429'));
  const result = await ask(QUESTION, { pick, write: reply('S등급은 50만 원입니다.', [1]) });
  assert.equal(result.kind, 'answer');
});

test('AI가 답이 없다고 하면 관련 부서를 안내한다', async () => {
  const write: Chat = async () => '생각해 보겠습니다. { "answerable": false }';
  assert.equal((await ask('마일스톤 순위를 볼 수 있나요?', { pick: noPick, write })).kind, 'none');
  assert.equal((await ask('오늘 학식 메뉴 뭐야', { pick: noPick, write })).kind, 'none');
});

test('AI가 실패하거나 엉뚱한 모양으로 답하거나 꺼져 있어도 공지는 보여 준다', async () => {
  const broken: (Ai | null)[] = [
    { pick: noPick, write: async () => Promise.reject(new Error('429')) },
    { pick: async () => '모르겠습니다.', write: async () => '모르겠습니다.' },
    null,
  ];
  for (const ai of broken) {
    const result = await ask(QUESTION, ai);
    assert.equal(result.kind, 'passages');
    assert.equal(result.passages[0].id, 'milestone-amount');
  }
});

test('공지와 겹치는 낱말이 거의 없고 AI도 없으면 답이 없다고 한다', async () => {
  assert.equal((await ask('파이썬으로 정렬 코드 짜줘', null)).kind, 'none');
});

test('답 문장에 섞인 근거 번호는 지우고, 그 번호를 근거 없는 숫자로 보지 않는다', async () => {
  const write = reply('S등급은 50만 원입니다[1]. 지원 현황에 따라 달라집니다 [1, 77].', [1]);
  const result = await ask(QUESTION, { pick: noPick, write });
  assert.equal(result.text, 'S등급은 50만 원입니다. 지원 현황에 따라 달라집니다.');
});

test('쓰지 않기로 한 문자는 바꿔서 내보낸다', async () => {
  const write = reply('S\u00b7A\u00b7B등급이 있습니다 \u2014 공\u2011지를 확인하세요.', [1]);
  const result = await ask(QUESTION, { pick: noPick, write });
  assert.equal(result.text, 'S/A/B등급이 있습니다, 공-지를 확인하세요.');
});

test('개인정보는 두 단계 모두 AI에 가기 전에 가린다', async () => {
  const sent: ChatMessage[] = [];
  const record =
    (answer: string): Chat =>
    async (messages) => {
      sent.push(...messages);
      return answer;
    };
  await ask('학번 202312345, 010-1234-5678, me@example.com인데 중급형 장학금 금액은?', {
    pick: record('{"picks": []}'),
    write: record('{"answerable": false}'),
  });
  const text = sent.map((message) => message.content).join('\n');
  assert.equal(sent.length, 4);
  assert.doesNotMatch(text, /202312345|010-1234-5678|me@example/);
  assert.equal(text.match(/\[학번\], \[전화번호\], \[이메일\]/g)?.length, 2);
});

test('가림 표시는 검색에 쓰지 않는다', async () => {
  const result = await ask('010-1234-5678인데 마일스톤 장학금 금액은 어떻게 되나요?', null);
  assert.equal(result.passages[0].id, 'milestone-amount');
});

test('가리기는 날짜와 금액을 건드리지 않는다', () => {
  const plain = '2027-01-10까지 1,000,000원, 3/4학년, 50% 이상, 2026.12.31';
  assert.equal(maskPersonal(plain), plain);
  assert.equal(maskPersonal('990101-1234567'), '[주민등록번호]');
  assert.equal(maskPersonal('계좌 123-4567-8901-23'), '계좌 [번호]');
});

test('설정이 하나라도 없으면 AI를 끈다', () => {
  assert.equal(readSettings({ AI_BASE_URL: 'https://ai.example/v1', AI_MODELS: 'a' }), null);
});

test('고르는 모델을 따로 정하지 않으면 답하는 모델을 같이 쓴다', () => {
  const env = { AI_BASE_URL: 'https://ai.example/v1/', AI_API_KEY: 'k', AI_MODELS: 'a@none, b' };
  const service = { baseUrl: 'https://ai.example/v1', apiKey: 'k' };
  const models = [
    { name: 'a', effort: 'none', ...service },
    { name: 'b', effort: undefined, ...service },
  ];
  assert.deepEqual(readSettings(env), { pickModels: models, writeModels: models });
  assert.deepEqual(readSettings({ ...env, AI_PICK_MODELS: 'c@low' })?.pickModels, [
    { name: 'c', effort: 'low', ...service },
  ]);
});

test('앞의 모델이 한도를 넘으면 예비 서비스에, 그다음 기본 서비스의 나머지 모델에 묻는다', async () => {
  const settings = readSettings({
    AI_BASE_URL: 'https://main.example/v1',
    AI_API_KEY: 'main-key',
    AI_MODELS: 'big@medium,small',
    AI_BACKUP_BASE_URL: 'https://backup.example/v1',
    AI_BACKUP_API_KEY: 'backup-key',
    AI_BACKUP_MODELS: '@cf/openai/big@medium',
    AI_BACKUP_PICK_MODELS: '@cf/openai/small',
  })!;
  const askWith = async (broken: string[]) => {
    const asked: string[] = [];
    const send = (async (url: string, init: RequestInit) => {
      const { model, reasoning_effort } = JSON.parse(String(init.body));
      const { Authorization } = init.headers as Record<string, string>;
      asked.push(`${new URL(url).host} ${Authorization} ${model} ${reasoning_effort}`);
      return broken.includes(model)
        ? new Response('한도 초과', { status: 429 })
        : Response.json({ choices: [{ message: { content: '{}' } }] });
    }) as typeof fetch;
    const answer = await createAi(settings, send).write([]).catch((error: Error) => error.message);
    return { answer, asked };
  };
  const main = 'main.example Bearer main-key';
  const backup = 'backup.example Bearer backup-key';
  assert.deepEqual((await askWith([])).asked, [`${main} big medium`]);
  assert.deepEqual(await askWith(['big']), {
    answer: '{}',
    asked: [`${main} big medium`, `${backup} @cf/openai/big medium`],
  });
  assert.deepEqual(await askWith(['big', '@cf/openai/big', 'small']), {
    answer: 'AI 서비스 응답 429',
    asked: [`${main} big medium`, `${backup} @cf/openai/big medium`, `${main} small undefined`],
  });
  assert.deepEqual(
    settings.pickModels.map(({ name, effort }) => [name, effort]),
    [
      ['big', 'medium'],
      ['@cf/openai/small', undefined],
      ['small', undefined],
    ],
  );
});

test('예비 서비스의 키가 비어 있으면 기본 서비스만 쓴다', () => {
  const env = { AI_BASE_URL: 'https://main.example/v1', AI_API_KEY: 'k', AI_MODELS: 'a' };
  const backup = { AI_BACKUP_BASE_URL: 'https://backup.example/v1', AI_BACKUP_API_KEY: '', AI_BACKUP_MODELS: 'b' };
  assert.deepEqual(readSettings({ ...env, ...backup }), readSettings(env));
});

test('답을 쓰기 전에 지금 읽는 공지의 제목을 알린다', async () => {
  const order: string[] = [];
  const write: Chat = async () => {
    order.push('쓰기');
    return JSON.stringify({ answerable: false });
  };
  await answerQuestion(QUESTION, knowledge, search, { pick: noPick, write }, (titles) => order.push(...titles));
  assert.equal(order.at(-1), '쓰기');
  assert.ok(order.includes(knowledge.find((item) => item.id === 'milestone-amount')!.title), order.join(', '));
  // 안내가 서로 다르다고 정리한 문단은 공지가 아니므로 넣지 않는다.
  assert.ok(order.every((title) => !knowledge.some((item) => item.sourceId === null && item.title === title)));
});

test('줄 중간에서 끊겨 와도 한 줄씩 읽는다', async () => {
  const text = `${JSON.stringify({ reading: ['마일스톤 장학금'] })}\n${JSON.stringify({ reply: { kind: 'none', text: null, passages: [] } })}\n`;
  const bytes = new TextEncoder().encode(text);
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      // 한글 한 글자가 둘로 나뉘는 자리까지 모두 잘라 보낸다.
      for (let index = 0; index < bytes.length; index += 5) controller.enqueue(bytes.slice(index, index + 5));
      controller.close();
    },
  });
  const lines = [];
  for await (const line of readLines(body)) lines.push(line);
  assert.deepEqual(lines, [{ reading: ['마일스톤 장학금'] }, { reply: { kind: 'none', text: null, passages: [] } }]);
});
