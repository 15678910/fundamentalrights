import { describe, expect, it } from "vitest";
import { axisMax, parseDaily, parsePages, parseRefs, parseTotal, rangeEnd, rangeStart } from "../../src/lib/admin/stats";

describe("기간은 한국 시간 자정부터 센다", () => {
  it("한국 시간 오전 8시(UTC 전날 23시)에도 오늘은 한국 날짜다", () => {
    expect(rangeStart(new Date("2026-12-21T23:00:00Z"), 1)).toBe("2026-12-21T15:00:00Z");
  });
  it("한국 시간 자정 직전과 직후에 날짜가 바뀐다", () => {
    expect(rangeStart(new Date("2026-12-22T14:59:59Z"), 1)).toBe("2026-12-21T15:00:00Z");
    expect(rangeStart(new Date("2026-12-22T15:00:00Z"), 1)).toBe("2026-12-22T15:00:00Z");
  });
  it("7일은 오늘을 포함한다", () => {
    expect(rangeStart(new Date("2026-12-22T03:00:00Z"), 7)).toBe("2026-12-15T15:00:00Z");
  });
  it("끝은 다음 정각이다", () => {
    expect(rangeEnd(new Date("2026-12-22T03:10:00Z"))).toBe("2026-12-22T04:00:00Z");
  });
});

describe("응답 해석", () => {
  it("방문자 수에서 이벤트를 뺀다", () => expect(parseTotal({ total: 12, total_events: 5 })).toBe(7));
  it("모양이 다르면 0명이 아니라 알 수 없음이다", () => {
    for (const bad of [null, {}, { total: "12" }, []]) expect(parseTotal(bad)).toBeNull();
  });
  it("일별 값과 화면·경로 목록을 읽는다", () => {
    expect(parseDaily({ stats: [{ day: "2026-12-22", daily: 3 }, { day: "<b>", daily: 1 }, null] })).toEqual([{ day: "2026-12-22", count: 3 }]);
    expect(parsePages({ hits: [{ path: "/a", title: "", count: 1 }, { path: "/b", title: "나", count: 4 }, { path: "click", count: 9, event: true }] }))
      .toEqual([{ name: "나", detail: "/b", count: 4 }, { name: "/a", detail: "/a", count: 1 }]);
    expect(parseRefs({ stats: [{ name: "", count: 2 }] })[0].name).toContain("알 수 없음");
    expect([parseDaily(null), parsePages("x"), parseRefs({})]).toEqual([[], [], []]);
  });
});

it("세로축은 최댓값 이상이고 가운데 눈금이 정수다", () => {
  for (let n = 0; n <= 3000; n++) {
    const top = axisMax(n);
    expect(top).toBeGreaterThanOrEqual(n);
    expect(Number.isInteger(top / 2)).toBe(true);
  }
});
