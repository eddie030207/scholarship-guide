// 답변의 근거가 되는 문단 모음이다. 공지 문단에, 안내가 서로 다른 곳을 정리한 문단을 더한다.
import type { SearchItem } from './search.ts';
import type { ProgramData, Source } from './types.ts';

export interface Passage extends SearchItem {
  sourceId: string;
  /** 원문에 그대로 있는지 확인할 때 쓰는 조각이다. */
  checks: string[];
}

export interface KnowledgeItem extends SearchItem {
  sourceId: string | null;
  conflictId: string | null;
}

export function buildKnowledge(passages: Passage[], programs: ProgramData, sources: Source[]): KnowledgeItem[] {
  const nameOf = (id: string) => {
    const { title, postedAt } = sources.find((source) => source.id === id)!;
    return postedAt ? `${postedAt}에 나온 「${title}」` : `「${title}」`;
  };
  return [
    ...passages.map(({ id, sourceId, title, keywords, text }) => ({
      id,
      sourceId,
      title,
      keywords,
      text,
      conflictId: null,
    })),
    ...programs.conflicts.map((conflict) => ({
      id: `conflict-${conflict.id}`,
      sourceId: null,
      title: conflict.title,
      keywords: '',
      text: [
        ...conflict.sides.map((side) => `${nameOf(side.sourceId)}에는 이렇게 적혀 있습니다. ${side.says}`),
        `권장: ${conflict.advice}`,
      ].join('\n'),
      conflictId: conflict.id,
    })),
  ];
}
