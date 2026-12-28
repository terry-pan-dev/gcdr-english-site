// Text of one page. The English text stays in the page and is also the key of
// the Chinese text in src/i18n/pages. If you change an English text, change its
// key there too: src/test/pageText.test.ts finds each text without Chinese.
//
//   const { tr, rich } = pageText(isChinese ? zh : {});
//   tr("Visiting Hours")
//   rich("See the <0>Events page</0>.", <a href="/events" />)
import {
  cloneElement,
  Fragment,
  type ReactElement,
  type ReactNode,
} from "react";

export type PageText = Record<string, string>;

// <0>text</0> or <0/>. The number is the position in the list of elements.
const TAG = /<(\d+)\/>|<(\d+)>(.*?)<\/\2>/gs;

function fill(text: string, elements: ReactElement[]): ReactNode[] {
  const nodes: ReactNode[] = [];
  let end = 0;
  for (const match of text.matchAll(TAG)) {
    if (match.index > end) nodes.push(text.slice(end, match.index));
    const element = elements[Number(match[1] ?? match[2])];
    nodes.push(
      match[3] === undefined
        ? cloneElement(element, { key: match.index })
        : cloneElement(
            element,
            { key: match.index },
            ...fill(match[3], elements),
          ),
    );
    end = match.index + match[0].length;
  }
  if (end < text.length) nodes.push(text.slice(end));
  return nodes;
}

export function pageText(chinese: PageText) {
  const tr = (text: string) => chinese[text] ?? text;
  const rich = (text: string, ...elements: ReactElement[]) => (
    <Fragment>{fill(tr(text), elements)}</Fragment>
  );
  return { tr, rich };
}
