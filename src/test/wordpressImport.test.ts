import { describe, expect, it } from "vitest";
import { categoriesOf } from "../../scripts/wordpress/categories";
import { convertPost, makeExcerpt } from "../../scripts/wordpress/convert";
import { mediaKeyOf, mimeOf } from "../../scripts/wordpress/media";

const uploads = "https://gcdrchinese.com/wp-content/uploads";

describe("conversion of old posts", () => {
  it("removes the page builder and keeps the text as Markdown", () => {
    const { content } = convertPost(
      `<div class="elementor"><style>.a{}</style><h3 class="x"><span>標題</span></h3><div><p style="color:red">第一段</p><p>&nbsp;</p><p>第二<strong>段</strong></p></div></div>`,
    );
    expect(content).toBe("### 標題\n\n第一段\n\n第二<strong>段</strong>");
  });

  it("keeps text that Markdown would change", () => {
    const { content } = convertPost("<p>1. 第一</p><p>* 星 *</p>");
    expect(content).toBe("<p>1. 第一</p>\n\n<p>* 星 *</p>");
  });

  it("keeps videos, without the settings that start them", () => {
    const { content } = convertPost(
      `<video autoplay loop src="https://example.com/a+b.mp4?_=3"></video>`,
    );
    expect(content).toBe(
      `<figure><video src="https://example.com/a+b.mp4" controls preload="metadata"></video></figure>`,
    );
  });

  it("uses the largest image, and gives its new address", () => {
    const { content, files } = convertPost(
      `<p>前<img src="${uploads}/a-300x200.jpg" srcset="${uploads}/a-300x200.jpg 300w, ${uploads}/a.jpg 1200w">後</p>`,
      { resolve: (url) => url.replace(uploads, "https://new.example") },
    );
    expect(files).toEqual([`${uploads}/a.jpg`]);
    expect(content).toBe(
      `前\n\n<figure><img src="https://new.example/a.jpg" alt="" loading="lazy" /></figure>\n\n後`,
    );
  });

  it("removes scripts and unsafe addresses", () => {
    const { content } = convertPost(
      `<script>alert(1)</script><p><a href="javascript:alert(1)">字</a></p>`,
    );
    expect(content).toBe("字");
  });

  it("makes a short text without the title", () => {
    expect(makeExcerpt("題目 內容", "題目")).toBe("內容");
    expect(makeExcerpt("", "題目")).toBe("題目");
    expect(makeExcerpt("字".repeat(200), "題目", 10)).toBe(
      `${"字".repeat(10)}…`,
    );
  });
});

it("selects one main category, and makes tags of the others", () => {
  const all = [
    { id: 1, name: "講經說法視頻", parent: 0 },
    { id: 2, name: "華嚴經", parent: 0 },
    { id: 3, name: "入法界品", parent: 2 },
    { id: 4, name: "所有博客", parent: 0 },
  ];
  expect(categoriesOf([1, 3, 4], all)).toEqual({
    category: "華嚴經",
    tags: ["講經說法視頻", "入法界品"],
  });
  expect(categoriesOf([4], all)).toEqual({ category: "所有博客", tags: [] });
});

it("names the copied files", () => {
  const image = mediaKeyOf(`${uploads}/2022/08/%E5%A4%96.PNG`);
  expect(image).toBe("media/wordpress/2022/08/外.PNG.webp");
  expect(mimeOf(image)).toBe("image/webp");
  expect(mediaKeyOf(`${uploads}/a.pdf`)).toBe("media/wordpress/a.pdf");
});
