import { describe, it, expect } from "vitest";
// Astro에 딸려 오는 패키지. Astro와 늘 같은 버전을 쓰도록 package.json에는 따로 적지 않는다.
import { createMarkdownProcessor } from "@astrojs/markdown-remark";
import config from "../astro.config.mjs";

// 사이트와 같은 마크다운 설정(astro.config.mjs)으로 바꿔 본다.
async function render(md: string) {
  const processor = await createMarkdownProcessor(config.markdown);
  return (await processor.render(md)).code;
}

describe("마크다운 물결표", () => {
  it("범위를 나타내는 물결표가 한 문단에 두 번 나와도 취소선이 되지 않는다", async () => {
    const html = await render("1차시: 1~3단계 / 2차시: 4~5단계 권장");
    expect(html).not.toContain("<del>");
    expect(html).toContain("1~3단계 / 2차시: 4~5단계");
  });

  it("물결표 두 개(~~)로 일부러 쓴 취소선은 그대로 된다", async () => {
    expect(await render("~~지운 글~~")).toContain("<del>지운 글</del>");
  });

  it("표·주소 자동 링크·할 일 목록·각주는 그대로 된다", async () => {
    const html = await render(
      "| 가 | 나 |\n| --- | --- |\n| 1 | 2 |\n\nhttps://fundamentalrights.kr\n\n- [x] 한 일\n\n글[^1]\n\n[^1]: 각주\n",
    );
    expect(html).toContain("<table>");
    expect(html).toContain('<a href="https://fundamentalrights.kr">');
    expect(html).toContain('type="checkbox"');
    expect(html).toContain("data-footnotes");
  });
});
