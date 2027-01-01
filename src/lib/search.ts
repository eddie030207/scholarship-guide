// 질문과 가까운 공지 문단을 찾는다. 한국어는 띄어쓰기와 조사가 제각각이라 두 글자씩 잘라 비교한다(BM25).
export interface SearchItem {
  id: string;
  title: string;
  /** 공지에는 없지만 학생이 질문할 때 쓰는 말이다. */
  keywords: string;
  text: string;
}

export interface Hit<T> {
  item: T;
  score: number;
  /** 질문의 낱말 중 이 문단에 있는 비율이다. 드문 낱말일수록 크게 센다. */
  coverage: number;
}

/** 학생이 쓰는 말과 공지에 적힌 말을 잇는다. */
export interface Alias {
  words: string[];
  means: string;
}

const SATURATION = 1.2;
const LENGTH_PENALTY = 0.4;

/** 어떤 질문에나 붙는 말끝이다. 그대로 두면 "받을 수 있나요"만으로 엉뚱한 공지가 올라온다. */
const COMMON = new Set(
  '수 있나 있어 있는 없나 나요 어요 에요 예요 이에 해요 돼요 되나 하나 인가 건가 가요 까요 을까 받을 해야 하면 니다 습니'.split(' '),
);

/** 영어와 숫자는 낱말 그대로, 한글은 두 글자씩 겹쳐 자른다. */
function grams(text: string): string[] {
  const words = text.toLowerCase().match(/[a-z]+|[0-9]+|[가-힣]+/g) ?? [];
  return words
    .flatMap((word) =>
      /[가-힣]{2}/.test(word) ? Array.from({ length: word.length - 1 }, (_, at) => word.slice(at, at + 2)) : [word],
    )
    .filter((gram) => !COMMON.has(gram));
}

export function createSearch<T extends SearchItem>(items: T[], aliases: Alias[]) {
  const documents = items.map(({ title, keywords, text }) => {
    const counts = new Map<string, number>();
    // 제목과 학생 말은 본문보다 짧지만 더 중요해서 두 번씩 넣는다.
    const all = grams([title, title, keywords, keywords, text].join(' '));
    for (const gram of all) counts.set(gram, (counts.get(gram) ?? 0) + 1);
    return { counts, length: all.length };
  });
  const average = documents.reduce((total, document) => total + document.length, 0) / documents.length;

  /** 드문 말일수록 크다. 어느 문단에도 없는 말이면 가장 크다. */
  const rarity = (gram: string) => {
    const found = documents.filter(({ counts }) => counts.has(gram)).length;
    return Math.log(1 + (documents.length - found + 0.5) / (found + 0.5));
  };

  return (question: string, limit: number): Hit<T>[] => {
    const meanings = aliases
      .filter(({ words }) => words.some((word) => question.toLowerCase().includes(word)))
      .map(({ means }) => means);
    const asked = [...new Set(grams([question, ...meanings].join(' ')))].map((gram) => ({
      gram,
      weight: rarity(gram),
    }));
    const total = asked.reduce((sum, { weight }) => sum + weight, 0);
    return documents
      .map(({ counts, length }, index) => {
        let score = 0;
        let matched = 0;
        for (const { gram, weight } of asked) {
          const count = counts.get(gram) ?? 0;
          if (count === 0) continue;
          const penalty = SATURATION * (1 - LENGTH_PENALTY + (LENGTH_PENALTY * length) / average);
          score += (weight * count * (SATURATION + 1)) / (count + penalty);
          matched += weight;
        }
        return { item: items[index], score, coverage: total === 0 ? 0 : matched / total };
      })
      .filter(({ score }) => score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);
  };
}
