import { describe, expect, it } from "vitest";
import { ASK_GROUPS, ASK_TAIL, fullQuestion } from "../../src/data/law-help/ask-ai";
import { AUDIENCES } from "../../src/data/law-help/audiences";

const questions = ASK_GROUPS.flatMap((g) => g.questions);

describe("AI 질문 예시", () => {
  it("대상 네 곳이 모두 있고 이름이 첫 화면과 같다", () => {
    expect(ASK_GROUPS.slice(1).map((g) => [g.id, g.name])).toEqual(AUDIENCES.map((a) => [a.id, a.name]));
  });
  it("개인을 알아볼 수 있는 정보를 채우는 자리가 없다", () => {
    const slots = questions.flatMap((q) => q.text.match(/\[[^\]]+\]/g) ?? []).filter((s) => s !== "[이름·주소·연락처·각종 번호·회사 이름을 지운 글]");
    expect(slots.length).toBeGreaterThan(0);
    for (const s of slots) expect(s).not.toMatch(/성명|^\[이름|내 이름|회사 이름|주민|등록번호|전화|연락처|생년월일|주소|계좌번호|사건번호/);
  });
  it("제출 서류를 대신 써 달라는 질문이 없다", () => {
    const doc = "(소장|고소장|답변서|준비서면|항고장|신청서|진정서|탄원서|청구서|내용증명)";
    const write = "(써|작성|완성)";
    for (const q of questions) expect(q.text).not.toMatch(new RegExp(`${doc}[^.]*${write}|${write}[^.]*${doc}`));
  });
  it("모든 질문에 근거 조문을 함께 묻는 문장이 붙는다", () => {
    for (const q of questions) expect(fullQuestion(q).endsWith(ASK_TAIL)).toBe(true);
  });
});
