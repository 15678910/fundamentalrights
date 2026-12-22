import { describe, expect, it } from "vitest";
import { axisMax, pacer, parseDaily, parsePages, parseRefs, parseTotal, rangeEnd, rangeStart } from "../../src/lib/admin/stats";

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

describe("GoatCounter 요청 간격", () => {
  const setup = () => {
    const log: string[] = [];
    return { log, paced: pacer(500, 1500, async (ms) => { log.push(`쉼 ${ms}`); }) };
  };
  it("동시에 불러도 하나가 끝나고 쉰 뒤에 다음 것을 보낸다", async () => {
    const { log, paced } = setup();
    const call = (n: string) => paced(async () => { log.push(`${n} 시작`); await Promise.resolve(); log.push(`${n} 끝`); return n; });
    expect(await Promise.all([call("a"), call("b")])).toEqual(["a", "b"]);
    expect(log.slice(0, 5)).toEqual(["a 시작", "a 끝", "쉼 500", "b 시작", "b 끝"]);
  });
  it.each([["429", { status: 429 }], ["연결 실패", { status: 0 }]])("%s이면 쉬었다가 한 번 더 시도한다", async (_, error) => {
    const { log, paced } = setup();
    let n = 0;
    expect(await paced(async () => { if (++n === 1) throw error; return n; })).toBe(2);
    expect(log[0]).toBe("쉼 1500");
  });
  it("계속 실패하면 두 번에서 멈추고, 다음 요청은 막히지 않는다", async () => {
    const { paced } = setup();
    let n = 0;
    await expect(paced(async () => { n++; throw { status: 429 }; })).rejects.toEqual({ status: 429 });
    expect(n).toBe(2);
    expect(await paced(async () => "ok")).toBe("ok");
  });
  it("토큰이 틀린 경우(401)는 다시 보내지 않는다", async () => {
    const { paced } = setup();
    let n = 0;
    await expect(paced(async () => { n++; throw { status: 401 }; })).rejects.toEqual({ status: 401 });
    expect(n).toBe(1);
  });
});
