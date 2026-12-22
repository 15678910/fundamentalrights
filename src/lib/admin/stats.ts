/** GoatCounter 읽기 API(https://www.goatcounter.com/api)의 응답을 관리자 방 숫자로 바꾼다. */
export const GOATCOUNTER_API = "https://fundamentalrights.goatcounter.com/api/v0";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const KST = 9 * HOUR;

export interface DayCount { day: string; count: number }
export interface NamedCount { name: string; detail: string; count: number }

/** 한국 시간 기준으로 오늘을 포함한 최근 n일의 시작 시각(UTC ISO, 초 단위). */
export function rangeStart(now: Date, days: number): string {
  const midnight = Math.floor((now.getTime() + KST) / DAY) * DAY - KST;
  return iso(new Date(midnight - (days - 1) * DAY));
}

/** 통계는 시간 단위로 묶이므로 끝 시각은 다음 정각으로 올린다. */
export function rangeEnd(now: Date): string {
  return iso(new Date(Math.ceil(now.getTime() / HOUR) * HOUR));
}

const iso = (d: Date) => d.toISOString().replace(/\.\d{3}Z$/, "Z");

const num = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : 0);
const str = (v: unknown): string => (typeof v === "string" ? v : "");
const rec = (v: unknown): Record<string, unknown> => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});
const arr = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.map(rec) : []);

/** total에는 단추 누름 같은 이벤트도 들어 있어 뺀다. 응답 모양이 다르면 0이 아니라 null을 준다. */
export function parseTotal(json: unknown): number | null {
  const r = rec(json);
  if (typeof r.total !== "number") return null;
  return Math.max(0, num(r.total) - num(r.total_events));
}

export function parseDaily(json: unknown): DayCount[] {
  return arr(rec(json).stats)
    .map((s) => ({ day: str(s.day).slice(0, 10), count: num(s.daily) }))
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d.day));
}

export function parsePages(json: unknown): NamedCount[] {
  return arr(rec(json).hits)
    .filter((h) => h.event !== true && str(h.path))
    .map((h) => ({ name: str(h.title) || str(h.path), detail: str(h.path), count: num(h.count) }))
    .sort((a, b) => b.count - a.count);
}

export function parseRefs(json: unknown): NamedCount[] {
  return arr(rec(json).stats).map((s) => ({ name: str(s.name) || "직접 방문·알 수 없음", detail: "", count: num(s.count) }));
}

/**
 * 요청을 한 줄로 세워 하나가 끝나고 gap(ms) 뒤에 다음 것을 보낸다.
 * GoatCounter는 1초에 4번까지만 받는데, 브라우저가 먼저 보내는 확인 요청(CORS preflight)도 세므로
 * 한 번 부를 때마다 두 번으로 계산된다. 넘으면 429가 오고, 확인 요청이 막히면 응답을 받지 못한다(status 0).
 * 그 두 경우만 retry(ms) 뒤에 한 번 더 시도한다.
 */
export function pacer(gap: number, retry: number, sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))) {
  let line: Promise<unknown> = Promise.resolve();
  return <T>(work: () => Promise<T>): Promise<T> => {
    const result = line.then(work).catch(async (e: unknown) => {
      const status = (e as { status?: number } | null)?.status;
      if (status !== 0 && status !== 429) throw e;
      await sleep(retry);
      return work();
    });
    line = result.catch(() => {}).then(() => sleep(gap));
    return result;
  };
}

/** 세로축 맨 위 값. 1·2·5 계열의 짝수 눈금으로 올려 가운데 눈금도 정수가 되게 한다. */
export function axisMax(max: number): number {
  if (max <= 2) return 2;
  const p = 10 ** Math.floor(Math.log10(max));
  for (const m of [1, 2, 4, 6, 8, 10]) if (m * p >= max && (m * p) % 2 === 0) return m * p;
  return 10 * p;
}
