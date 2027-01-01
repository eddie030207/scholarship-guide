// 실제 AI에 시험 질문을 모두 묻고 결과를 파일로 남긴다. 무료 한도(분당 10회)를 지키느라 질문 하나에 몇 초씩 걸린다.
// 사용법: node --env-file=.env.local scripts/evaluate-answers.mjs [질문 파일] [결과 파일]
import { readFileSync, writeFileSync } from 'node:fs';
import { answerQuestion } from '../src/lib/answer.ts';
import { createAi, readSettings } from '../src/lib/chat.ts';
import { buildKnowledge } from '../src/lib/knowledge.ts';
import { createSearch } from '../src/lib/search.ts';

const [questionFile = 'test/questions.json', resultFile = 'evaluation.json'] = process.argv.slice(2);
const INTERVAL = 6_500;

const read = (path) => JSON.parse(readFileSync(path, 'utf8'));
const data = (name) => read(new URL(`../data/${name}`, import.meta.url));
const settings = readSettings(process.env);
if (!settings) throw new Error('AI 설정이 없습니다. .env.local을 확인하세요.');

const knowledge = buildKnowledge(data('passages.json').passages, data('programs.json'), data('sources.json').sources);
const search = createSearch(knowledge, data('aliases.json'));
const ai = createAi(settings);

/** 답이 있는 질문은 알맞은 공지를 대고 답했는지, 없는 질문은 없다고 했는지만 본다. 내용이 맞는지는 사람이 읽고 정한다. */
function judge({ expect }, { kind, passages }) {
  if (!expect) return kind === 'none';
  return kind === 'answer' && passages.some((passage) => expect.includes(passage.id));
}

const results = [];
for (const question of read(questionFile)) {
  const started = Date.now();
  const answer = await answerQuestion(question.q, knowledge, search, ai);
  const seconds = (Date.now() - started) / 1000;
  const right = judge(question, answer);
  results.push({
    q: question.q,
    from: question.from,
    answerable: Boolean(question.expect),
    kind: answer.kind,
    text: answer.text,
    cites: answer.passages.map((passage) => passage.id),
    right,
    seconds,
  });
  console.log(`${right ? '맞음' : '확인'} ${answer.kind} ${seconds.toFixed(1)}초 ${question.q}`);
  await new Promise((done) => setTimeout(done, Math.max(0, INTERVAL - (Date.now() - started))));
}

writeFileSync(resultFile, `${JSON.stringify(results, null, 2)}\n`);
const count = (list) => `${list.filter((result) => result.right).length}/${list.length}`;
console.log(`답이 있는 질문 ${count(results.filter((result) => result.answerable))}`);
console.log(`답이 없는 질문 ${count(results.filter((result) => !result.answerable))}`);
