import { describe, expect, it } from "vitest";
import { isSelfExcluded, setSelfExcluded } from "../../src/lib/admin/self";

function fakeStore() {
  const m = new Map<string, string>();
  return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
}

describe("본인 방문 제외", () => {
  it("처음에는 제외되지 않는다", () => expect(isSelfExcluded(fakeStore())).toBe(false));
  it("count.js가 읽는 이름과 값으로 저장한다", () => {
    const s = fakeStore();
    setSelfExcluded(s, true);
    expect([...s.m]).toEqual([["skipgc", "t"]]);
    expect(isSelfExcluded(s)).toBe(true);
  });
  it("다시 세면 흔적을 지운다", () => {
    const s = fakeStore();
    setSelfExcluded(s, true);
    setSelfExcluded(s, false);
    expect(s.m.size).toBe(0);
  });
});
