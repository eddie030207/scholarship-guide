import { Fragment, type ReactNode } from 'react';

/** 글 속의 {이름} 자리에 링크 같은 요소를 넣는다. */
export function Fill({ text, values }: { text: string; values: Record<string, ReactNode> }) {
  return text
    .split(/\{([^}]+)\}/)
    .map((part, index) => <Fragment key={index}>{index % 2 === 1 ? values[part] : part}</Fragment>);
}
