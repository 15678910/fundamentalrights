import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { limits, topics } from "../src/data/suggestions";
import { hall, honorQuery, listQuery, postQuery, problem, repliesQuery, replyProblem, sharedId, shareText, toHonor, toPosts, toReplies } from "../src/lib/suggestions";

const ok = { topic: "quiz", body: "퀴즈 해설을 더 쉽게 써 주세요.", name: "곰" };

describe("제안 글 입력 검사", () => {
  it("알맞은 글은 통과한다. 이름은 비워도 된다", () => {
    expect(problem(ok)).toBeNull();
    expect(problem({ ...ok, name: "" })).toBeNull();
  });
  it.each([
    ["정하지 않은 분류", { topic: "ad" }],
    ["너무 짧은 글", { body: "음" }],
    ["너무 긴 글", { body: "가".repeat(limits.bodyMax + 1) }],
    ["너무 긴 이름", { name: "가".repeat(limits.nameMax + 1) }],
    ["휴대전화", { body: "010-1234-5678로 연락 주세요" }],
    ["이메일", { body: "kid.kim@example.com 으로 보내요" }],
    ["링크", { body: "여기 보세요 https://spam.example" }],
    ["이름 속 전화번호", { name: "01012345678" }],
    ["이름 속 보이지 않는 글자", { name: "곰\u200B돌" }],
    ["띄어 쓴 휴대전화", { body: "010 - 1234 - 5678 로 연락" }],
    ["전각 숫자 휴대전화", { body: "０１０-１２３４-５６７８ 입니다" }],
    ["국제 번호", { body: "+82 10-1234-5678 입니다" }],
    ["집 전화", { body: "02-123-4567 로 걸어요" }],
    ["http 없는 링크", { body: "open.kakao.com/o/abc 로 오세요" }],
    ["공백뿐인 글", { body: "      " }],
    ["방향 뒤집는 문자", { body: "안녕하세요 \u202E 반대로" }],
    ["운영자 사칭", { name: "운영자" }],
  ])("%s은(는) 알려 주고 막는다", (_name, change) => {
    expect(problem({ ...ok, ...change })).toEqual(expect.any(String));
  });
  it.each(["2002. 2004. 2008년 결정", "2010 2011 2012년 자료", "2010.01.15-2011.12.31 사이", "2010-2015 2018 비교", "1002 1003 1004 문항"])("숫자 나열 '%s'은(는) 전화번호로 보지 않는다", (body) => {
    expect(problem({ ...ok, body })).toBeNull();
  });
  it("연도와 조문 번호가 든 글은 막지 않는다", () => {
    expect(problem({ ...ok, body: "2016, 2017, 2018년 결정을 비교해 주세요. 헌법 제10조도요." })).toBeNull();
  });
});

describe("제안 목록", () => {
  const row = (id: string, at: string) => ({ document: { name: `p/documents/suggestions/${id}`, fields: {
    topic: { stringValue: "quiz" }, body: { stringValue: `글 ${id}` }, nickname: { stringValue: "" }, createdAt: { timestampValue: at },
  } } });

  it("저장소 응답에서 글만 뽑는다. 빈 줄은 버린다", () => {
    expect(toPosts([row("a", "2026-12-23T00:00:00Z"), { readTime: "x" }])).toEqual([
      { id: "a", topic: "quiz", body: "글 a", nickname: "", createdAt: "2026-12-23T00:00:00Z" },
    ]);
    expect(toPosts(null)).toEqual([]);
  });
  it("새 글부터 정해진 수만 읽고, 더 보기는 마지막 글 다음부터 읽는다", () => {
    const first = listQuery().structuredQuery;
    expect(first.limit).toBe(limits.page);
    expect(first.orderBy[0].direction).toBe("DESCENDING");
    expect(first).not.toHaveProperty("startAt");
    expect(listQuery({ createdAt: "2026-12-23T00:00:00Z", name: "p/documents/suggestions/a" }).structuredQuery.startAt)
      .toEqual({ values: [{ timestampValue: "2026-12-23T00:00:00Z" }, { referenceValue: "p/documents/suggestions/a" }], before: false });
  });
});

describe("명예의 전당", () => {
  const row = (id: string, name: string) => ({ document: { name: `p/documents/honor/${id}`, fields: { name: { stringValue: name } } } });

  it("저장소 응답에서 글 번호와 이름을 뽑는다", () => {
    expect(toHonor([row("a", "김하늘"), { readTime: "x" }])).toEqual([{ id: "a", name: "김하늘" }]);
    expect(toHonor({ error: 1 })).toEqual([]);
  });
  it("같은 이름은 한 번만 보이고 몇 번인지 센다. 처음 나온 순서를 지킨다", () => {
    expect(hall([{ id: "c", name: "곰" }, { id: "b", name: "김하늘" }, { id: "a", name: "곰" }]))
      .toEqual([{ name: "곰", count: 2 }, { name: "김하늘", count: 1 }]);
  });
  it("최근에 승인한 이름부터 정해진 수만 읽는다", () => {
    const q = honorQuery().structuredQuery;
    expect(q.from).toEqual([{ collectionId: "honor" }]);
    expect(q.limit).toBe(limits.honor);
    expect(q.orderBy).toEqual([{ field: { fieldPath: "approvedAt" }, direction: "DESCENDING" }]);
  });
});

describe("반영 소식", () => {
  const row = (id: string, body: string) => ({ document: { name: `p/documents/replies/${id}`, fields: { body: { stringValue: body }, updatedAt: { timestampValue: "2026-12-24T00:00:00Z" } } } });

  it("저장소 응답에서 글 번호·소식·시각을 뽑는다", () => {
    expect(toReplies([row("a", "글씨를 키웠습니다."), { readTime: "x" }])).toEqual([{ id: "a", body: "글씨를 키웠습니다.", updatedAt: "2026-12-24T00:00:00Z" }]);
    expect(toReplies({ error: 1 })).toEqual([]);
  });
  it("화면에 보이는 글의 소식만 읽는다", () => {
    const q = repliesQuery(["p/documents/replies/a", "p/documents/replies/b"]).structuredQuery;
    expect(q.from).toEqual([{ collectionId: "replies" }]);
    expect(q.limit).toBe(limits.page);
    expect(q.where).toEqual({ fieldFilter: { field: { fieldPath: "__name__" }, op: "IN", value: { arrayValue: { values: [{ referenceValue: "p/documents/replies/a" }, { referenceValue: "p/documents/replies/b" }] } } } });
  });
  it("올릴 소식 검사: 빈 글, 긴 글, 글자 방향 문자는 알려 주고 막는다", () => {
    expect(replyProblem("글씨를 키웠습니다.")).toBeNull();
    for (const bad of ["", "가".repeat(limits.replyMax + 1), "고쳤어요 \u202E"]) expect(replyProblem(bad)).toEqual(expect.any(String));
  });
  it("나눠 받은 글 하나만 읽는다", () => {
    const q = postQuery("p/documents/suggestions/a").structuredQuery;
    expect(q.limit).toBe(1);
    expect(q.where).toEqual({ fieldFilter: { field: { fieldPath: "__name__" }, op: "EQUAL", value: { referenceValue: "p/documents/suggestions/a" } } });
  });
  it("주소에서 글 번호를 읽는다. 화면이 만든 모양이 아니면 버린다", () => {
    expect(sharedId("?post=0123456789abcdef0123")).toBe("0123456789abcdef0123");
    expect(sharedId("?emulator&post=0123456789abcdef0123")).toBe("0123456789abcdef0123");
    for (const bad of ["", "?post=", "?post=abc", "?post=../honor/x", "?post=0123456789ABCDEF0123", "?post=0123456789abcdef01234"]) expect(sharedId(bad)).toBeNull();
  });
  it("나눌 글에 반영한 내용을 담는다", () => {
    expect(shareText("글씨를 키웠습니다.")).toBe("✅ 제안을 반영했어요: 글씨를 키웠습니다.");
  });
});

describe("화면의 기준과 저장 규칙이 같다", () => {
  const rules = readFileSync("firebase/firestore.rules", "utf8");
  it("분류 목록", () => {
    expect(rules).toContain(`[${topics.map((t) => `'${t.id}'`).join(", ")}]`);
  });
  it("글자 수와 한 번에 읽는 수", () => {
    expect(rules).toContain(`data.body.trim().size() >= ${limits.bodyMin}`);
    expect(rules).toContain(`data.body.size() <= ${limits.bodyMax}`);
    expect(rules).toContain(`data.name.size() <= ${limits.nameMax}`);
    expect(rules).toContain(`data.nickname == ''`);
    expect(rules).toContain(`request.query.limit <= ${limits.honor}`);
    expect(rules).toContain(`request.query.limit <= ${limits.page}`);
    expect(rules).toContain(`data.body.size() <= ${limits.replyMax}`);
  });
});
