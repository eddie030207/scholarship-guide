// 화면에 나오는 글은 모두 data/copy.json에 있다. 글 속의 {이름}은 값이 들어가는 자리다.
import copy from '../../data/copy.json' with { type: 'json' };

export { copy };

/** 앞은 받침이 있을 때, 뒤는 받침이 없을 때 쓰는 조사다. */
const PARTICLES = [
  ['이에요', '예요'],
  ['으로', '로'],
  ['을', '를'],
  ['은', '는'],
  ['이', '가'],
  ['과', '와'],
];

const SLOT = new RegExp(`\\{([^}]+)\\}(?:(${PARTICLES.flat().join('|')})(?=[\\s.,)!?]|$))?`, 'g');

/** {이름}에 값을 넣고, 바로 뒤의 조사를 값의 받침에 맞춘다. */
export function fill(text: string, values: Record<string, string | number>): string {
  return text.replace(SLOT, (_, name: string, particle?: string) => {
    const value = String(values[name]);
    return particle ? value + agree(value, particle) : value;
  });
}

function agree(word: string, particle: string): string {
  const [closed, open] = PARTICLES.find((pair) => pair.includes(particle))!;
  const last = word.replace(/[^가-힣A-Za-z0-9]+$/, '').at(-1) ?? '';
  const final = /[가-힣]/.test(last) ? (last.charCodeAt(0) - 0xac00) % 28 : (SOUNDS[last.toUpperCase()] ?? 0);
  return final === 0 || (closed === '으로' && final === RIEUL) ? open : closed;
}

const RIEUL = 8;
/** 숫자와 영어를 읽을 때 나는 받침이다. ㄹ만 따로 가리고 나머지는 1로 적는다. */
const SOUNDS: Record<string, number> = { 0: 1, 1: RIEUL, 3: 1, 6: 1, 7: RIEUL, 8: RIEUL, L: RIEUL, M: 1, N: 1, R: RIEUL };
