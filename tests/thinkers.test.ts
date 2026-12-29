import { describe, it, expect } from "vitest";
import { thinkers, thoughtLinks, thinkerRegions, relations, thoughtQuestions, linksOfArticle, thinkerOf, originalOf, nameMarker, foreignNames } from "../src/data/thinkers";

const articles = Array.from({ length: 30 }, (_, i) => i + 10);

describe("기본권을 생각한 사람들", () => {
  it("이름표가 겹치지 않고 지역마다 오래된 사람부터 나온다", () => {
    const ids = thinkers.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) {
      expect(id).toMatch(/^[a-z-]+$/);
      expect(["marks", "by-right", ...thinkerRegions.map((r) => r.key)]).not.toContain(id);
    }
    for (const r of thinkerRegions) {
      const years = thinkers.filter((t) => t.region === r.key).map((t) => t.sort);
      expect(years.length).toBeGreaterThan(0);
      expect(years).toEqual([...years].sort((a, b) => a - b));
    }
  });

  it("모든 사상가에게 소개·한계·출처와 연결이 있다", () => {
    for (const t of thinkers) {
      for (const text of [t.name, t.original, t.years, t.who, t.limit]) expect(text.trim()).toBeTruthy();
      expect(t.sources.length).toBeGreaterThan(0);
      expect(thoughtLinks.some((l) => l.thinker === t.id)).toBe(true);
    }
  });

  it("모든 연결에 생각·다른 점·까닭·원전·출처가 있고 같은 짝이 두 번 나오지 않는다", () => {
    const pairs = thoughtLinks.map((l) => `${l.thinker}-${l.article}`);
    expect(new Set(pairs).size).toBe(pairs.length);
    const keys = relations.map((r) => r.key);
    for (const l of thoughtLinks) {
      expect(thinkerOf(l.thinker)).toBeTruthy();
      expect(articles).toContain(l.article);
      expect(keys).toContain(l.relation);
      for (const text of [l.work, l.place, l.idea, l.gap, l.why]) expect(text.trim()).toBeTruthy();
      expect(l.sources.length).toBeGreaterThan(0);
    }
    for (const s of [...thinkers, ...thoughtLinks].flatMap((x) => x.sources)) {
      expect(s.label).toBeTruthy();
      expect(s.url).toMatch(/^https:\/\//);
    }
  });

  it("조문마다 사상가와 질문이 있고, 제30조 말고는 동서양이 함께 있다", () => {
    for (const a of articles) {
      const west = linksOfArticle(a).map((l) => thinkerOf(l.thinker).region === "west");
      expect(west.length).toBeGreaterThan(0);
      expect(thoughtQuestions[a]).toBeTruthy();
      if (a !== 30) { expect(west).toContain(true); expect(west).toContain(false); }
    }
  });

  it("외국인에게만 원어 이름이 괄호로 붙는다", () => {
    for (const t of thinkers) {
      const shown = t.name + originalOf(t);
      if (t.region === "korea") expect(shown).toBe(t.name);
      else {
        expect(shown).toContain(t.original);
        expect(shown.match(/\(/g)?.length).toBe(1);
      }
    }
  });

  it("설명 글의 외국인 이름은 처음 나올 때 한 번만 원어가 붙는다", () => {
    const texts = [...thinkers.flatMap((t) => [t.who, t.limit]), ...thoughtLinks.flatMap((l) => [l.idea, l.gap, l.why, l.work, l.place])];
    const mark = nameMarker();
    const all = texts.map(mark).join("\n");
    for (const [name, original] of foreignNames) {
      expect(all.split(`${name}(${original})`).length, name).toBe(2);
    }
    expect(nameMarker(["ambedkar"])("암베드카르가")).toBe("암베드카르가");
  });
});
