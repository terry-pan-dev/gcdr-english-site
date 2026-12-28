// A post of the old site can be in many categories, also on two levels. Our
// posts have one category and a list of tags.

import { decodeText } from "./convert";

export interface WpCategory {
  id: number;
  name: string;
  parent: number;
}

// The first category that a post has here becomes its main category. The most
// exact subjects come first.
const ORDER = [
  "華嚴經",
  "虛雲老和尚畫傳",
  "宣化上人紀念特輯",
  "上人年譜",
  "上人法語",
  "上人開示",
  "佛教音樂",
  "大乘佛经",
  "近永法师",
  "恆實法師",
  "恆揚法師",
  "恆懿法師",
  "近賦法師",
  "近傳法師 近威法師",
  "法宴",
  "講經說法視頻",
  "金岸法界",
  "所有博客",
];

// "All posts" gives no information when a post has a different category also
const NOT_A_TAG = "所有博客";

export function categoriesOf(ids: number[], all: WpCategory[]) {
  const byId = new Map(all.map((c) => [c.id, c]));
  const main = new Set<string>();
  const names = new Set<string>();
  for (const id of ids) {
    let category = byId.get(id);
    while (category) {
      const name = decodeText(category.name);
      names.add(name);
      if (!category.parent) main.add(name);
      category = byId.get(category.parent);
    }
  }
  const rank = (name: string) =>
    ORDER.includes(name) ? ORDER.indexOf(name) : ORDER.length;
  const category = [...main].sort((a, b) => rank(a) - rank(b))[0] ?? NOT_A_TAG;
  names.delete(category);
  names.delete(NOT_A_TAG);
  return { category, tags: [...names] };
}
