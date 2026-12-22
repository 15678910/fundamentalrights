import { describe, expect, it } from "vitest";
import { buildAdminDeadlineReport, type AdminDeadlineInput } from "../../src/lib/law-help/admin-deadline";

const run = (over: Partial<AdminDeadlineInput>) => {
  const report = buildAdminDeadlineReport({ today: "2026-03-02", kind: "general", claimType: "revocation", ...over });
  const pick = (key: "adminAppeal" | "suit") => report.routes.find((r) => r.key === key)!;
  return { report, appeal: pick("adminAppeal"), suit: pick("suit") };
};

describe("국가공무원 소청 — 국가공무원법 제76조 제1항", () => {
  it("30일이며 90일·180일을 쓰지 않는다", () => {
    const { appeal } = run({ kind: "publicOfficer", knownDate: "2026-02-10", dispositionDate: "2026-02-09" });
    expect(appeal.deadline).toBe("2026-03-12");
    expect(appeal.limits.map((l) => l.key)).toEqual(["known30"]);
    expect(appeal.statute).toContain("제76조");
  });
  it("청구기간을 알리지 않았다고 해도 180일로 늘어나지 않는다", () => {
    const { appeal } = run({ kind: "publicOfficer", knownDate: "2026-02-10", periodNotNotified: true, noticedPeriodDays: 120 });
    expect(appeal.limits.map((l) => l.key)).toEqual(["known30"]);
  });
});

describe("기산일이 빠졌을 때 긴 한도를 마감일로 내세우지 않는다", () => {
  it("처분이 있었던 날만 있으면 마감일을 비운다", () => {
    const { appeal, suit } = run({ dispositionDate: "2026-01-01" });
    for (const r of [appeal, suit]) {
      expect(r.status).toBe("needStart");
      expect(r.deadline).toBeNull();
      expect(r.limits).toHaveLength(1);
    }
  });
  it("긴 한도마저 지났으면 지난 것으로 알린다", () => {
    expect(run({ dispositionDate: "2024-01-02" }).suit.status).toBe("expired");
  });
  it("청구기간을 알리지 않은 경우 심판의 180일은 실제 마감일이다", () => {
    const { appeal } = run({ dispositionDate: "2026-01-01", periodNotNotified: true });
    expect(appeal.status).toBe("open");
    expect(appeal.deadline).toBe("2026-06-30");
  });
  it("재결이 있은 날만 있으면 마감일을 비운다", () => {
    const { suit } = run({ wentThroughAppeal: true, rulingDate: "2026-02-02" });
    expect(suit.status).toBe("needStart");
    expect(suit.deadline).toBeNull();
  });
});

describe("필요적 전치", () => {
  for (const kind of ["driversLicense", "publicOfficer", "tax", "customs"] as const) {
    it(`${kind}: 재결 전 소송에는 날짜를 내지 않는다`, () => {
      const { suit } = run({ kind, knownDate: "2026-02-10", dispositionDate: "2026-02-09" });
      expect(suit.status).toBe("needAppealFirst");
      expect(suit.deadline).toBeNull();
      expect(suit.limits).toEqual([]);
    });
  }
  it("무효확인소송에는 전치를 요구하지 않는다 (행정소송법 제38조 제1항은 제18조를 준용하지 않음)", () => {
    const { suit, report } = run({ kind: "driversLicense", claimType: "nullity" });
    expect(suit.status).toBe("noLimit");
    expect(report.mandatoryPreAppeal).toBe(false);
  });
});

describe("국세·관세 결정 뒤 소송 — 통지받은 날부터 90일만", () => {
  it.each([["tax", "국세기본법 제56조 제3항"], ["customs", "관세법 제120조 제3항"]] as const)("%s", (kind, statute) => {
    const { suit } = run({ kind, wentThroughAppeal: true, rulingServedDate: "2026-02-02", rulingDate: "2026-01-30" });
    expect(suit.limits).toEqual([expect.objectContaining({ key: "ruling90", statute, date: "2026-05-04" })]);
  });
  it("부작위는 계산하지 않는다", () => {
    expect(run({ kind: "tax", claimType: "inaction", knownDate: "2026-02-10" }).appeal.status).toBe("outOfScope");
  });
});

describe("말일이 토요일·일요일이면 월요일 — 민법 제161조", () => {
  it("토요일 만료를 월요일로 옮기고 원래 날짜를 남긴다", () => {
    const { appeal } = run({ knownDate: "2026-01-04" }); // +90 = 4월 4일(토)
    expect(appeal.deadline).toBe("2026-04-06");
    expect(appeal.limits[0].movedFrom).toBe("2026-04-04");
  });
});

it("오늘 이후 날짜를 넣으면 알린다", () => {
  expect(run({ knownDate: "2026-05-01" }).report.warnings).toContain("futureDate");
  expect(run({ knownDate: "2026-03-02" }).report.warnings).not.toContain("futureDate");
});
