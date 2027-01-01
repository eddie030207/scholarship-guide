// 데이터에 적어 둔 근거 문장과 날짜가 지금도 원문에 그대로 있는지 확인한다.
// 공지가 수정 표시 없이 바뀐 적이 있어서, 배포하기 전에 사람이 한 번씩 돌린다.
import { readFileSync } from 'node:fs';

const SYSTEM_PAGES = 'https://swcss.pusan.ac.kr/api/bootcamp/completion-pages';
const HEADERS = { 'User-Agent': 'Mozilla/5.0' };

const read = (name) => JSON.parse(readFileSync(new URL(`../data/${name}`, import.meta.url), 'utf8'));
const { sources } = read('sources.json');
const programs = read('programs.json');
const { passages } = read('passages.json');

/** 띄어쓰기와 문장 부호는 빼고 글자와 숫자만 비교한다. */
const normalize = (text) => text.replace(/[^\p{L}\p{N}%]/gu, '').toLowerCase();

/** 이름으로 적힌 기호(&rarr; 등)는 비교할 때 어차피 빠지므로 빈칸으로 바꾼다. */
function htmlToText(html) {
  return html
    .replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&[a-z]+;/gi, ' ');
}

/** 데이터를 끝까지 훑어서 근거 문장이나 날짜 칸이 있는 항목을 모은다. */
function collectClaims(value, claims = []) {
  if (Array.isArray(value)) {
    for (const item of value) collectClaims(item, claims);
  } else if (value && typeof value === 'object') {
    if (value.sourceId && (value.quote || value.fromField)) claims.push(value);
    for (const item of Object.values(value)) collectClaims(item, claims);
  }
  return claims;
}

async function load(url) {
  const response = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(25_000) });
  if (!response.ok) throw new Error(`${url} 응답 ${response.status}`);
  return response;
}

const claims = [
  ...collectClaims(programs),
  ...passages.flatMap(({ sourceId, checks }) => checks.map((quote) => ({ sourceId, quote }))),
];
const pages = await (await load(SYSTEM_PAGES)).json();
let problems = 0;

for (const source of sources) {
  const mine = claims.filter((claim) => claim.sourceId === source.id);
  if (source.check === 'manual') {
    console.log(`[직접 확인] ${source.title}: 근거 ${mine.length}개`);
    continue;
  }

  const page = pages.find((item) => item.id === source.pageId);
  const original = source.check === 'system' ? page.guideContent : htmlToText(await (await load(source.checkUrl ?? source.url)).text());
  const haystack = normalize(original);
  const changed = mine.flatMap((claim) => {
    if (claim.fromField) {
      const now = `${page.applicationStartAt} ~ ${page.applicationEndAt}`;
      const saved = `${claim.start} ~ ${claim.end}`;
      return now === saved ? [] : [`날짜가 ${saved}에서 ${now}로 바뀌었습니다.`];
    }
    return haystack.includes(normalize(claim.quote)) ? [] : [`원문에 없는 문장입니다: ${claim.quote}`];
  });

  problems += changed.length;
  console.log(`[${changed.length === 0 ? '그대로' : '바뀜'}] ${source.title}: 근거 ${mine.length}개`);
  for (const line of changed) console.log(`    ${line}`);
}

console.log(problems === 0 ? '바뀐 곳이 없습니다.' : `확인할 곳이 ${problems}개 있습니다.`);
process.exitCode = problems === 0 ? 0 : 1;
