import { readFileSync } from "node:fs";
import { describe, it, expect } from "vitest";
import { DIFFICULTIES, DEFAULT_DIFFICULTY, isDifficulty } from "../src/lib/difficulty";

describe("difficulty", () => {
  it("정확히 3단계를 순서대로 정의한다", () => {
    expect(DIFFICULTIES.map((d) => d.key)).toEqual(["easy", "normal", "detailed"]);
  });

  it("기본값은 easy(쉬운 말)이다", () => {
    expect(DEFAULT_DIFFICULTY).toBe("easy");
  });

  it("유효한 난이도 키를 판별한다", () => {
    expect(isDifficulty("normal")).toBe(true);
    expect(isDifficulty("expert")).toBe(false);
  });

  it("단추 모양을 style 속성으로 적지 않는다(고른 단추 색을 덮어쓰지 않게)", () => {
    const html = readFileSync("src/components/DifficultyToggle.astro", "utf8").split("<style>")[0];
    expect(html).not.toContain("style=");
  });
});
