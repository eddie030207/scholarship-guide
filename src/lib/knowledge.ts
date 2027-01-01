// 답변의 근거가 되는 문단 모음이다. 공지 문단에, 안내가 서로 다른 곳을 정리한 문단을 더한다.
import type { SearchItem } from './search.ts';
import type { ProgramData, Source } from './types.ts';

export interface Passage extends SearchItem {
  sourceId: string;
  /** 원문에 그대로 있는지 확인할 때 쓰는 조각이다. */
  checks: string[];
  /** 이 내용과 어긋나는 안내가 있으면 그 충돌의 번호다. */
  conflictId?: string;
}

export interface KnowledgeItem extends SearchItem {
  /** 충돌을 정리한 문단이면 null이다. */
  sourceId: string | null;
  /** 이 문단이 정리한 충돌이거나, 이 문단과 함께 보여 줘야 하는 충돌이다. */
  conflictId: string | null;
}

/** 충돌을 정리한 문단의 번호다. */
export const conflictItemId = (conflictId: string) => `conflict-${conflictId}`;

export function buildKnowledge(passages: Passage[], programs: ProgramData, sources: Source[]): KnowledgeItem[] {
  const nameOf = (id: string) => {
    const { title, postedAt } = sources.find((source) => source.id === id)!;
    return postedAt ? `${postedAt}에 나온 「${title}」` : `「${title}」`;
  };
  return [
    ...passages.map(({ id, sourceId, title, keywords, text, conflictId }) => ({
      id,
      sourceId,
      title,
      keywords,
      text,
      conflictId: conflictId ?? null,
    })),
    ...programs.conflicts.map((conflict) => ({
      id: conflictItemId(conflict.id),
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
