import { readdirSync, readFileSync } from "node:fs";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { events } from "../data/events";
import { photoCollections } from "../data/gallery";
import galleryPhotos from "../i18n/pages/gallery-photos";
import eventTexts from "../i18n/pages/events";

const dictionaries = import.meta.glob<{ default: Record<string, string> }>(
  "../i18n/pages/*.ts",
  { eager: true },
);

const TAG = /<\/?\d+\/?>/g;
const tagsOf = (text: string) => (text.match(TAG) ?? []).sort();

/** The English texts in tr("…") and rich("…"), and the dictionary of the file. */
function textsOf(path: string) {
  const source = readFileSync(path, "utf8");
  const dictionary = /i18n\/page-titles"/.test(source)
    ? "page-titles"
    : source.match(/i18n\/pages\/([\w-]+)"/)?.[1];
  if (!dictionary) return null;

  const code = path.endsWith(".astro") ? source.replace(/^---$/gm, "") : source;
  const file = ts.createSourceFile(
    path,
    code,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const texts: string[] = [];
  const visit = (node: ts.Node) => {
    if (
      ts.isCallExpression(node) &&
      /^(tr|rich)$/.test(node.expression.getText()) &&
      ts.isStringLiteral(node.arguments[0])
    ) {
      texts.push(node.arguments[0].text);
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return { dictionary, texts };
}

describe("Chinese text of the pages", () => {
  const files = ["src/components", "src/data", "src/pages"]
    .flatMap((folder) =>
      readdirSync(folder, { recursive: true, encoding: "utf8" }).map(
        (name) => `${folder}/${name}`,
      ),
    )
    .filter((name) => /\.(ts|tsx|astro)$/.test(name));
  const pages = files.flatMap((path) => {
    const found = textsOf(path);
    return found ? [{ path, ...found }] : [];
  });

  it.each(pages)("$path has Chinese for each text", ({ dictionary, texts }) => {
    const chinese = dictionaries[`../i18n/pages/${dictionary}.ts`].default;
    expect(texts.filter((text) => !chinese[text])).toEqual([]);
  });

  it("has Chinese for the texts of the event schedule", () => {
    const chinese: Record<string, string> = eventTexts;
    const texts = events.flatMap(({ title, time, note, sessions }) => [
      title,
      ...[time ?? []].flat(),
      ...(note ? [note] : []),
      ...(sessions ?? []).flatMap((session) => [session.time, session.label]),
    ]);
    expect(texts.filter((text) => !chinese[text])).toEqual([]);
  });

  it("has Chinese for the texts of the photographs", () => {
    const chinese: Record<string, string> = galleryPhotos;
    const texts = Object.entries(photoCollections).flatMap(
      ([category, photos]) => [category, ...Object.values(photos)],
    );
    expect(texts.filter((text) => !chinese[text])).toEqual([]);
  });

  it("keeps the links and line breaks", () => {
    const wrong = Object.values(dictionaries).flatMap(({ default: texts }) =>
      Object.entries(texts)
        .filter(([en, zh]) => tagsOf(en).join() !== tagsOf(zh).join())
        .map(([en]) => en),
    );
    expect(wrong).toEqual([]);
  });
});
