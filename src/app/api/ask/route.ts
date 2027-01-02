// 질문 하나를 받아 공지 문단과 함께 답한다. 이 앱에서 서버를 쓰는 곳은 여기뿐이고, 질문은 어디에도 기록하지 않는다.
import aliases from '../../../../data/aliases.json';
import passagesJson from '../../../../data/passages.json';
import { answerQuestion } from '../../../lib/answer.ts';
import { createAi, readSettings } from '../../../lib/chat.ts';
import { copy, fill } from '../../../lib/copy.ts';
import { programData, sources } from '../../../lib/data.ts';
import { buildKnowledge } from '../../../lib/knowledge.ts';
import { createSearch } from '../../../lib/search.ts';
import type { AskLine } from '../../../lib/lines.ts';

export const maxDuration = 30;

const MAX_LENGTH = 300;
const knowledge = buildKnowledge(passagesJson.passages, programData, sources);
const search = createSearch(knowledge, aliases);
const settings = readSettings(process.env);
const ai = settings && createAi(settings);

export async function POST(request: Request) {
  if (!isFromThisSite(request)) {
    return Response.json({ message: copy.ask.badOrigin }, { status: 403 });
  }
  const body = await request.json().catch(() => null);
  const question = typeof body?.question === 'string' ? body.question.trim() : '';
  if (question.length < 2 || question.length > MAX_LENGTH) {
    return Response.json({ message: fill(copy.ask.badLength, { 최대: MAX_LENGTH }) }, { status: 400 });
  }

  // 답을 다 쓸 때까지 몇 초가 걸리므로, 찾은 공지의 제목을 먼저 보내고 답을 이어서 보낸다.
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (line: AskLine) => controller.enqueue(encoder.encode(`${JSON.stringify(line)}\n`));
      const { kind, text, passages } = await answerQuestion(question, knowledge, search, ai, (reading) =>
        send({ reading }),
      );
      send({
        reply: {
          kind,
          text,
          passages: passages.map(({ id, title, text: body, sourceId, conflictId }) => ({
            id,
            title,
            text: body,
            sourceId,
            conflictId,
          })),
        },
      });
      controller.close();
    },
  });
  return new Response(stream, {
    headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

/** 다른 사이트나 스크립트가 무료 한도를 대신 써 버리지 못하게 막는다. */
function isFromThisSite(request: Request): boolean {
  const origin = request.headers.get('origin');
  return origin !== null && URL.canParse(origin) && new URL(origin).host === request.headers.get('host');
}
