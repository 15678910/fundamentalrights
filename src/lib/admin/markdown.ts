/**
 * 제안서용 아주 작은 마크다운 해석기. HTML 문자열을 만들지 않고 구조만 돌려준다.
 * 화면에서는 textContent로만 넣으므로 본문에 태그가 있어도 실행되지 않는다.
 */
export type Block =
  | { type: "heading"; level: 1 | 2 | 3; text: string }
  | { type: "paragraph"; text: string }
  | { type: "quote"; text: string }
  | { type: "list"; ordered: boolean; items: string[] }
  | { type: "table"; head: string[]; rows: string[][] };

export interface Span { text: string; bold: boolean }

const cells = (line: string) => line.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
const isTableRule = (line: string | undefined) => !!line && /^\s*\|?[\s:|-]*-{3,}[\s:|-]*$/.test(line) && line.includes("|");
const BULLET = /^\s*[-*]\s+(.*)$/;
const NUMBER = /^\s*\d+[.)]\s+(.*)$/;

export function parseMarkdown(source: string): Block[] {
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  const blocks: Block[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    const h = /^(#{1,3})\s+(.*)$/.exec(line);
    if (h) { blocks.push({ type: "heading", level: h[1].length as 1 | 2 | 3, text: h[2].trim() }); i++; continue; }
    if (line.includes("|") && isTableRule(lines[i + 1])) {
      const head = cells(line);
      const rows: string[][] = [];
      for (i += 2; i < lines.length && lines[i].includes("|"); i++) rows.push(cells(lines[i]));
      blocks.push({ type: "table", head, rows });
      continue;
    }
    const rule = BULLET.test(line) ? BULLET : NUMBER.test(line) ? NUMBER : null;
    if (rule) {
      const items: string[] = [];
      for (; i < lines.length && rule.test(lines[i]); i++) items.push(rule.exec(lines[i])![1].trim());
      blocks.push({ type: "list", ordered: rule === NUMBER, items });
      continue;
    }
    if (/^>\s?/.test(line)) {
      const text: string[] = [];
      for (; i < lines.length && /^>\s?/.test(lines[i]); i++) text.push(lines[i].replace(/^>\s?/, "").trim());
      blocks.push({ type: "quote", text: text.join(" ") });
      continue;
    }
    const text: string[] = [line.trim()];
    for (i++; i < lines.length && lines[i].trim() && !/^(#{1,3}\s|>)/.test(lines[i]) && !BULLET.test(lines[i]) && !NUMBER.test(lines[i]) && !lines[i].includes("|"); i++) text.push(lines[i].trim());
    blocks.push({ type: "paragraph", text: text.join(" ") });
  }
  return blocks;
}

export function parseSpans(text: string): Span[] {
  return text.split(/(\*\*[^*]+\*\*)/).filter(Boolean).map((t) =>
    /^\*\*[^*]+\*\*$/.test(t) ? { text: t.slice(2, -2), bold: true } : { text: t, bold: false });
}
