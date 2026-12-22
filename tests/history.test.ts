import { readFileSync, readdirSync } from "node:fs";
import { describe, it, expect } from "vitest";
import { regions, eras, historyCases } from "../src/data/history";

describe("역사 속 기본권", () => {
  it("이름표가 겹치지 않는다", () => {
    const ids = historyCases.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9-]+$/);
  });

  for (const { key, name } of regions) {
    const items = historyCases.filter((c) => c.region === key);

    it(`${name}: 시대마다 사례가 있고 오래된 것부터 나온다`, () => {
      for (const era of eras) expect(items.some((c) => c.era === era.key)).toBe(true);
      const years = items.map((c) => c.year);
      expect(years).toEqual([...years].sort((a, b) => a - b));
      const order = items.map((c) => eras.findIndex((e) => e.key === c.era));
      expect(order).toEqual([...order].sort((a, b) => a - b));
    });
  }

  it("설명·한계·질문·조문·출처가 빠짐없다", () => {
    for (const c of historyCases) {
      for (const text of [c.when, c.title, c.easy, c.story, c.limit, c.today, c.think]) expect(text.trim()).toBeTruthy();
      expect(c.articles.length).toBeGreaterThan(0);
      expect(new Set(c.articles).size).toBe(c.articles.length);
      for (const a of c.articles) { expect(a).toBeGreaterThanOrEqual(10); expect(a).toBeLessThanOrEqual(39); }
      expect(c.sources.length).toBeGreaterThan(0);
      for (const s of c.sources) { expect(s.label).toBeTruthy(); expect(s.url).toMatch(/^https:\/\//); }
    }
  });

  it("오늘의 헌법 설명에서 따옴표로 옮긴 말은 조문과 글자까지 같다", () => {
    const dir = "src/content/rights";
    const articles = readdirSync(dir).filter((f) => f.endsWith(".md"))
      .map((f) => /^original: (.*)$/m.exec(readFileSync(`${dir}/${f}`, "utf8"))?.[1] ?? "").join("\n");
    const quotes = historyCases.flatMap((c) => c.today.match(/“[^”]+”/g) ?? []);
    expect(quotes.length).toBeGreaterThan(0);
    for (const q of quotes) expect(articles).toContain(q.slice(1, -1));
  });
});
