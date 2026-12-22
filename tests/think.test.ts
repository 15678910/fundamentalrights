import { describe, it, expect } from "vitest";
import { thinkTopics } from "../src/data/thinking";
import { parseRecord, otherExamples, ANSWERS } from "../src/lib/think";

describe("생각의 세 걸음 주제 문장", () => {
  it("주제 주소가 겹치지 않는다", () => {
    const slugs = thinkTopics.map((t) => t.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  for (const topic of thinkTopics) {
    it(`${topic.slug}: 모든 선택에 질문과 예시가 빠짐없이 있다`, () => {
      expect(topic.choices.length).toBeGreaterThanOrEqual(3);
      for (const c of topic.choices) {
        expect(c.q1).toBeTruthy();
        expect(c.q2).toBeTruthy();
        expect(c.example).toBeTruthy();
        for (const a of ANSWERS) expect(c.q3[a.id]).toBeTruthy();
      }
    });

    it(`${topic.slug}: 출처 링크는 모두 https다`, () => {
      const urls = [
        ...(topic.facts?.items ?? []).map((f) => f.source.url),
        ...(topic.history ?? []).map((h) => h.source.url),
        ...(topic.sides ?? []).flatMap((s) => s.sources.map((x) => x.url)),
        ...(topic.duties ? [topic.duties.source.url] : []),
      ];
      for (const u of urls) expect(u).toMatch(/^https:\/\//);
    });

    it(`${topic.slug}: 맡은 일에는 모두 헌법 조문이 붙어 있다`, () => {
      for (const d of topic.duties?.items ?? []) {
        expect(d.text).toBeTruthy();
        expect(d.article).toMatch(/^제\d+조( [①-⑩])?$/);
      }
    });

    it(`${topic.slug}: 양쪽 이유는 같은 수다`, () => {
      if (!topic.sides) return;
      expect(topic.sides.length).toBe(2);
      expect(topic.sides[0].points.length).toBe(topic.sides[1].points.length);
      for (const s of topic.sides) expect(s.sources.length).toBeGreaterThan(0);
    });
  }
});

describe("저장 기록 읽기", () => {
  const ids = ["a", "b"];
  it("없거나 깨진 기록은 빈 기록이 된다", () => {
    expect(parseRecord(null, ids)).toEqual({});
    expect(parseRecord("{망가짐", ids)).toEqual({});
    expect(parseRecord("[1,2]", ids)).toEqual({});
    expect(parseRecord("null", ids)).toEqual({});
  });
  it("모르는 선택 id가 있으면 처음부터 시작한다", () => {
    expect(parseRecord(JSON.stringify({ start: "zzz", why: "x" }), ids)).toEqual({});
  });
  it("알맞은 값만 남긴다", () => {
    const raw = JSON.stringify({ start: "a", a2: "maybe", step: 3, why: 5, q1: "뜻", now: "zzz", extra: 1 });
    expect(parseRecord(raw, ids)).toEqual({ start: "a", step: 3, q1: "뜻" });
  });
});

describe("다른 선택의 예시 이유", () => {
  it("내가 고른 것은 빼고 보여 준다", () => {
    const topic = thinkTopics[0];
    const first = topic.choices[0];
    const others = otherExamples(topic, first.id);
    expect(others.length).toBe(topic.choices.length - 1);
    expect(others.map((o) => o.text)).not.toContain(first.example);
  });
});
