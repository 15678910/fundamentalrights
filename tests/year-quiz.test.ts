import { describe, it, expect } from "vitest";
import { yearQuizzes, branches, quizLevels, quizTitle } from "../src/data/year-quiz";

/** 수준마다 있어야 할 문제 수(가장 적게, 가장 많게) */
const size = { elementary: [5, 8], middle: [8, 12], high: [8, 12], general: [10, 24] } as const;

describe("올해의 기본권 침해 사례 퀴즈", () => {
  it("해가 겹치지 않고 이름에 그해가 들어간다", () => {
    const years = yearQuizzes.map((q) => q.year);
    expect(years.length).toBeGreaterThan(0);
    expect(new Set(years).size).toBe(years.length);
    expect(quizTitle(2026)).toBe("2026년 기본권 침해 사례 퀴즈");
  });

  for (const quiz of yearQuizzes) {
    const generalIds = new Set(quiz.levels.general.map((item) => item.id));

    for (const { key, name } of quizLevels) {
      const items = quiz.levels[key];

      describe(`${quiz.year} ${name}`, () => {
        it("문제 수가 알맞고 모두 그해에 결정된 사건이다", () => {
          expect(items.length).toBeGreaterThanOrEqual(size[key][0]);
          expect(items.length).toBeLessThanOrEqual(size[key][1]);
          for (const item of items) expect(item.decidedOn).toMatch(new RegExp(`^${quiz.year}-\\d{2}-\\d{2}$`));
        });

        it("사건이 겹치지 않고 모두 일반 문제에도 있다", () => {
          const ids = items.map((item) => item.id);
          expect(new Set(ids).size).toBe(ids.length);
          for (const id of ids) expect(generalIds).toContain(id);
        });

        it("사법부·행정부·입법부 순서로 묶여 있고 세 곳 모두 문제가 있다", () => {
          const order = items.map((item) => branches.findIndex((b) => b.name === item.branch));
          expect(order).not.toContain(-1);
          expect(order).toEqual([...order].sort((a, b) => a - b));
          expect(new Set(order).size).toBe(branches.length);
        });

        it("보기·정답·해설·출처가 빠짐없다", () => {
          for (const item of items) {
            expect(item.question).toBeTruthy();
            expect(item.explanation).toBeTruthy();
            expect(item.right).toBeTruthy();
            expect(item.options.length).toBeGreaterThanOrEqual(3);
            expect(new Set(item.options).size).toBe(item.options.length);
            expect(item.options[item.answer]).toBeTruthy();
            expect(item.source.url).toMatch(/^https:\/\//);
          }
        });

        it("정답이 한 번호에 몰리지 않는다", () => {
          const counts = new Map<number, number>();
          for (const i of items) counts.set(i.answer, (counts.get(i.answer) ?? 0) + 1);
          expect(Math.max(...counts.values())).toBeLessThanOrEqual(Math.ceil(items.length / 2));
        });
      });
    }

    it(`${quiz.year}: 초등 문제에는 계엄·체포·가혹행위 사건이 없다`, () => {
      const ids = quiz.levels.elementary.map((item) => item.id);
      for (const id of ["martial-law", "arrest", "cadet", "saturday-visit"]) expect(ids).not.toContain(id);
    });

    it(`${quiz.year}: 특별 문제가 있으면 정답·해설·출처가 있다`, () => {
      const bonus = quiz.bonus;
      if (!bonus) return;
      expect(new Set(bonus.options).size).toBe(bonus.options.length);
      expect(bonus.options[bonus.answer]).toBeTruthy();
      expect(bonus.points.length).toBeGreaterThan(0);
      expect(bonus.sources.length).toBeGreaterThan(0);
      for (const source of bonus.sources) expect(source.url).toMatch(/^https:\/\//);
    });
  }
});
