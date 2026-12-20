import { describe, it, expect, beforeAll } from "vitest";

// 브라우저용 스크립트(public/scripts/mastery.js)를 그대로 불러와 시험한다.
const store: Record<string, string> = {};
(globalThis as any).localStorage = {
  getItem: (k: string) => (k in store ? store[k] : null),
  setItem: (k: string, v: string) => { store[k] = v; },
  removeItem: (k: string) => { delete store[k]; },
};
(globalThis as any).CustomEvent = class { constructor(public type: string) {} };
(globalThis as any).dispatchEvent = () => true;

let M: any;
beforeAll(async () => {
  await import("../public/scripts/mastery.js");
  M = (globalThis as any).Mastery;
});

const qs = ["가", "나", "다"];

describe("익힘 기록", () => {
  it("기록이 없으면 '아직'(new)이다", () => {
    expect(M.evaluate({}, 10, qs).status).toBe("new");
  });
  it("일부만 풀었거나 틀렸으면 '연습 중'(practicing)이다", () => {
    expect(M.evaluate({ "10|가": 1 }, 10, qs).status).toBe("practicing");
    expect(M.evaluate({ "10|가": 1, "10|나": 1, "10|다": 0 }, 10, qs).status).toBe("practicing");
  });
  it("문제의 90% 이상을 가장 최근에 맞히면 '익힘'(mastered)이다", () => {
    const r = M.evaluate({ "10|가": 1, "10|나": 1, "10|다": 1 }, 10, qs);
    expect(r.status).toBe("mastered");
    expect(r.correct).toBe(3);
  });
  it("다른 조항의 기록은 섞이지 않는다", () => {
    expect(M.evaluate({ "11|가": 1, "11|나": 1, "11|다": 1 }, 10, qs).status).toBe("new");
  });
  it("문제가 없으면 익힘이 되지 않는다", () => {
    expect(M.evaluate({}, 10, []).status).toBe("new");
  });
  it("record는 가장 최근 결과만 남기고, 틀리면 익힘에서 내려온다", () => {
    qs.forEach((q) => M.record(10, q, true));
    expect(M.stats(10, qs).status).toBe("mastered");
    M.record(10, "가", false);
    expect(M.stats(10, qs).status).toBe("practicing");
    M.clear();
    expect(M.stats(10, qs).status).toBe("new");
  });
  it("저장 내용이 깨져 있어도 오류 없이 빈 기록으로 시작한다", () => {
    store["mastery-v1"] = "{깨짐";
    expect(() => M.load()).not.toThrow();
  });
});
