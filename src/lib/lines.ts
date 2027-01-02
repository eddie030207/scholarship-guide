// 질문의 답은 JSON을 한 줄에 하나씩 보낸다. 먼저 읽고 있는 공지의 제목이, 마지막에 답이 온다.
export interface Reply {
  kind: 'answer' | 'passages' | 'none';
  text: string | null;
  passages: { id: string; title: string; text: string; sourceId: string | null; conflictId: string | null }[];
}

export type AskLine = { reading: string[] } | { reply: Reply };

/** 여러 조각으로 나뉘어 와도 한 줄이 다 모였을 때만 돌려준다. */
export async function* readLines(body: ReadableStream<Uint8Array>): AsyncGenerator<AskLine> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let rest = '';
  for (;;) {
    const { value, done } = await reader.read();
    rest += decoder.decode(value, { stream: !done });
    const lines = rest.split('\n');
    rest = done ? '' : lines.pop()!;
    for (const line of lines) if (line) yield JSON.parse(line);
    if (done) return;
  }
}
