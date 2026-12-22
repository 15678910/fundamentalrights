import { expect, it } from "vitest";
import { parseMarkdown, parseSpans } from "../../src/lib/admin/markdown";

it("제목·문단·목록·표·인용을 나눈다", () => {
  const blocks = parseMarkdown("# 제목\r\n\r\n첫 줄\r\n둘째 줄\n- 가\n- 나\n\n1. 하나\n2. 둘\n\n| 항목 | 값 |\n|---|---|\n| 갑 | 1 |\n\n> 주의\n> 계속");
  expect(blocks).toEqual([
    { type: "heading", level: 1, text: "제목" },
    { type: "paragraph", text: "첫 줄 둘째 줄" },
    { type: "list", ordered: false, items: ["가", "나"] },
    { type: "list", ordered: true, items: ["하나", "둘"] },
    { type: "table", head: ["항목", "값"], rows: [["갑", "1"]] },
    { type: "quote", text: "주의 계속" },
  ]);
});

it("태그는 글자 그대로 남는다", () => {
  expect(parseMarkdown("<img src=x onerror=alert(1)>")).toEqual([{ type: "paragraph", text: "<img src=x onerror=alert(1)>" }]);
});

it("끝나지 않는 입력이 없다", () => {
  for (const s of ["|", "| a |", "#", "####  x", ">", "-", "**", "a | b", "|---|"]) expect(Array.isArray(parseMarkdown(s))).toBe(true);
});

it("굵은 글씨를 나눈다", () => {
  expect(parseSpans("가 **나** 다")).toEqual([{ text: "가 ", bold: false }, { text: "나", bold: true }, { text: " 다", bold: false }]);
});
