import { describe, it, expect } from "vitest";
import { yearQuizzes, branches } from "../src/data/year-quiz";

describe("연말 결산 퀴즈 문제", () => {
  it("해가 겹치지 않는다", () => {
    const years = yearQuizzes.map((q) => q.year);
    expect(years.length).toBeGreaterThan(0);
    expect(new Set(years).size).toBe(years.length);
  });

  for (const quiz of yearQuizzes) {
    it(`${quiz.year}: 5~24문제이고 모두 그해에 결정된 사건이다`, () => {
      expect(quiz.items.length).toBeGreaterThanOrEqual(5);
      expect(quiz.items.length).toBeLessThanOrEqual(24);
      for (const item of quiz.items) {
        expect(item.decidedOn).toMatch(new RegExp(`^${quiz.year}-\\d{2}-\\d{2}$`));
      }
    });

    it(`${quiz.year}: 사법부·행정부·입법부 순서로 묶여 있고 세 곳 모두 문제가 있다`, () => {
      const order = quiz.items.map((item) => branches.findIndex((b) => b.name === item.branch));
      expect(order).not.toContain(-1);
      expect(order).toEqual([...order].sort((a, b) => a - b));
      expect(new Set(order).size).toBe(branches.length);
    });

    it(`${quiz.year}: 보기·정답·해설·출처가 빠짐없다`, () => {
      for (const item of quiz.items) {
        expect(item.question).toBeTruthy();
        expect(item.explanation).toBeTruthy();
        expect(item.right).toBeTruthy();
        expect(item.options.length).toBeGreaterThanOrEqual(3);
        expect(new Set(item.options).size).toBe(item.options.length);
        expect(item.options[item.answer]).toBeTruthy();
        expect(item.source.url).toMatch(/^https:\/\//);
      }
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

    it(`${quiz.year}: 정답이 한 번호에 몰리지 않는다`, () => {
      const counts = new Map<number, number>();
      for (const i of quiz.items) counts.set(i.answer, (counts.get(i.answer) ?? 0) + 1);
      expect(Math.max(...counts.values())).toBeLessThanOrEqual(Math.ceil(quiz.items.length / 2));
    });
  }
});
