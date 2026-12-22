// Firestore 규칙 시험. 실행: npm run test:rules (로컬 에뮬레이터에서만 돈다. 운영 데이터에 닿지 않는다.)
import assert from "node:assert/strict";

const host = process.env.FIRESTORE_EMULATOR_HOST;
if (!host) throw new Error("에뮬레이터 안에서만 실행한다: npm run test:rules");
const project = "demo-fundamentalrights";
const base = `http://${host}/v1/projects/${project}/databases/(default)/documents`;
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const token = (email, { verified = true, provider = "google.com" } = {}) => {
  const now = Math.floor(Date.now() / 1000);
  return `${b64({ alg: "none", typ: "JWT" })}.${b64({
    iss: `https://securetoken.google.com/${project}`, aud: project, sub: "u1", user_id: "u1", iat: now, exp: now + 3600, auth_time: now,
    email, email_verified: verified, firebase: { sign_in_provider: provider, identities: {} },
  })}.`;
};
const call = async (method, path, auth, body) => (await fetch(`${base}${path}`, {
  method, headers: { "Content-Type": "application/json", ...(auth ? { Authorization: `Bearer ${auth}` } : {}) }, body: body && JSON.stringify(body),
})).status;
const s = (v) => ({ stringValue: v });
const save = (id, fields, auth, time = true) => call("POST", ":commit", auth, { writes: [{
  update: { name: `projects/${project}/databases/(default)/documents/${id}`, fields },
  ...(time ? { updateTransforms: [{ fieldPath: time === true ? "updatedAt" : time, setToServerValue: "REQUEST_TIME" }] } : {}),
}] });

const by = { updatedBy: s("admin@example.com") };
const OWNER = "owner"; // 에뮬레이터 전용: 규칙을 건너뛴다(콘솔에서 넣는 것과 같다)
const admin = token("admin@example.com");
const outsiders = {
  "비로그인": null,
  "목록에 없는 계정": token("other@example.com"),
  "이메일 미확인": token("admin@example.com", { verified: false }),
  "비밀번호 가입": token("admin@example.com", { provider: "password" }),
  "이메일 없는 익명": token(undefined, { provider: "anonymous" }),
};
let n = 0;
const is = (actual, expected, name) => { assert.equal(actual, expected, name); n++; };

is(await save("admins/admin@example.com", { memo: s("시험") }, OWNER, false), 200, "준비: 관리자 등록");

for (const [who, auth] of Object.entries(outsiders)) {
  is(await call("GET", "/adminRoom/proposal", auth), 403, `${who}: 제안서 읽기`);
  is(await call("GET", "/adminRoom/stats", auth), 403, `${who}: 토큰 읽기`);
  is(await call("GET", "/adminRoom", auth), 403, `${who}: 목록 읽기`);
  is(await save("adminRoom/proposal", { ...by, body: s("x") }, auth), 403, `${who}: 제안서 쓰기`);
  is(await save("adminRoom/stats", { ...by, token: s("x") }, auth), 403, `${who}: 토큰 쓰기`);
  is(await save("admins/other@example.com", {}, auth, false), 403, `${who}: 스스로 관리자 등록`);
  is(await call("GET", "/admins", auth), 403, `${who}: 관리자 목록 읽기`);
}

is(await call("GET", "/adminRoom/proposal", admin), 404, "관리자: 아직 없는 제안서는 없음으로 보인다");
is(await save("adminRoom/proposal", { ...by, body: s("본문") }, admin), 200, "관리자: 제안서 저장");
is(await call("GET", "/adminRoom/proposal", admin), 200, "관리자: 제안서 읽기");
is(await save("adminRoom/stats", { ...by, token: s("t") }, admin), 200, "관리자: 토큰 저장");
is(await call("GET", "/adminRoom/stats", admin), 200, "관리자: 토큰 읽기");
is(await save("adminRoom/proposal", { ...by, body: s("가".repeat(100001)) }, admin), 403, "관리자: 너무 긴 본문");
is(await save("adminRoom/proposal", { ...by, body: s("x"), extra: s("y") }, admin), 403, "관리자: 다른 항목 끼워 넣기");
is(await save("adminRoom/proposal", { body: s("x") }, admin), 403, "관리자: 저장한 사람 빠뜨리기");
is(await save("adminRoom/proposal", { body: s("x"), updatedBy: s("other@example.com") }, admin), 403, "관리자: 다른 사람 이름으로 저장");
is(await save("adminRoom/stats", { token: s("x") }, admin), 403, "관리자: 토큰 저장한 사람 빠뜨리기");
is(await save("adminRoom/stats", { token: s("x"), updatedBy: s("other@example.com") }, admin), 403, "관리자: 다른 사람 이름으로 토큰 저장");
is(await save("adminRoom/other", { ...by, body: s("x") }, admin), 403, "관리자: 정하지 않은 문서");
is(await call("DELETE", "/adminRoom/proposal", admin), 403, "관리자: 웹에서 지우기");
is(await save("admins/new@example.com", {}, admin, false), 403, "관리자: 웹에서 다른 관리자 추가");
is(await call("GET", "/admins/admin@example.com", admin), 403, "관리자: 관리자 목록 읽기");

// 기존 참여 신청 규칙이 그대로인지
const person = { field: s("teacher"), nickname: s("곰"), avatar: s("🐻") };
is(await save("participants/p1", person, null, "createdAt"), 200, "신청 현황: 누구나 한 번 쓰기");
is(await call("GET", "/participants", null), 200, "신청 현황: 누구나 읽기");
is(await save("participants/p1", person, admin, "createdAt"), 403, "신청 현황: 고치기 금지");
is(await save("applications/a1", { ...person, consent: { booleanValue: true }, contact: s("a@example.com") }, null, "createdAt"), 200, "신청서: 쓰기");
is(await call("GET", "/applications/a1", null), 403, "신청서: 비로그인 읽기 금지");
is(await call("GET", "/applications/a1", admin), 403, "신청서: 관리자도 웹에서 읽기 금지");
// 제안 글: 누구나 읽고 한 번 쓰기, 지우기는 관리자만
const post = { topic: s("quiz"), body: s("퀴즈에 해설을 더 쉽게 써 주세요."), nickname: s("곰") };
const list = (limit, auth = null, more = {}) => call("POST", ":runQuery", auth, { structuredQuery: { from: [{ collectionId: "suggestions" }], ...(limit ? { limit } : {}), ...more } });
const sid = (n) => `suggestions/${String(n).padStart(20, "0")}`; // 화면이 만드는 것과 같은 20자리 번호
is(await save(sid(1), post, null, "createdAt"), 200, "제안: 누구나 쓰기");
is(await save(sid(2), { ...post, nickname: s("") }, null, "createdAt"), 200, "제안: 별명 없이 쓰기");
is(await call("GET", "/" + sid(1), null), 200, "제안: 누구나 읽기");
is(await list(30), 200, "제안: 30개씩 목록 읽기");
is(await list(31), 403, "제안: 한 번에 30개 넘게 읽기 금지");
is(await list(100, admin), 200, "관리자: 100개 읽기");
is(await list(101, admin), 403, "관리자: 100개 넘게 읽기 금지");
is(await list(30, null, { offset: 1 }), 403, "제안: 건너뛰어 읽기 금지");
const order = ["createdAt", "__name__"].map((fieldPath) => ({ field: { fieldPath }, direction: "DESCENDING" }));
is(await list(30, null, { orderBy: order }), 200, "제안: 화면이 쓰는 정렬로 읽기");
is(await list(0), 403, "제안: 개수 제한 없이 읽기 금지");
is(await save(sid(1), { ...post, body: s("바꿔치기 합니다.") }, null, "createdAt"), 403, "제안: 고치기 금지");
is(await save(sid(1), { ...post, body: s("바꿔치기 합니다.") }, admin, "createdAt"), 403, "제안: 관리자도 고치기 금지");
const bad = {
  "너무 짧은 글": { body: s("음") },
  "너무 긴 글": { body: s("가".repeat(501)) },
  "너무 긴 별명": { nickname: s("가".repeat(13)) },
  "정하지 않은 분류": { topic: s("ad") },
  "다른 항목 끼워 넣기": { contact: s("x") },
  "본문 속 휴대전화": { body: s("연락 주세요 010-1234-5678 입니다") },
  "본문 속 붙여 쓴 휴대전화": { body: s("첫 줄\n01012345678") },
  "본문 속 이메일": { body: s("메일은 kid.kim@example.com 이에요") },
  "본문 속 링크": { body: s("여기 보세요 HTTPS://spam.example") },
  "본문 속 www": { body: s("www.spam.example 오세요") },
  "별명 속 전화번호": { nickname: s("01012345678") },
  "띄어 쓴 휴대전화": { body: s("010 - 1234 - 5678 로 연락") },
  "괄호 섞은 휴대전화": { body: s("010)1234_5678 입니다") },
  "전각 숫자 휴대전화": { body: s("０１０-１２３４-５６７８ 입니다") },
  "국제 번호": { body: s("+82 10-1234-5678 입니다") },
  "집 전화": { body: s("02-123-4567 로 걸어요") },
  "띄어 쓴 이메일": { body: s("kid @ example.com 이에요") },
  "http 없는 링크": { body: s("open.kakao.com/o/abc 로 오세요") },
  "짧은 링크": { body: s("bit.ly/abc 눌러 보세요") },
  "공백뿐인 글": { body: s("      ") },
  "줄바꿈 도배": { body: s("가나다\n\n\n\n\n라마바") },
  "방향 뒤집는 문자": { body: s("안녕하세요 \u202E 반대로") },
  "운영자 사칭": { nickname: s("운영자") },
  "두 줄 별명": { nickname: s("곰\n돌이") },
};
let i = 0;
for (const [name, change] of Object.entries(bad)) is(await save(sid(100 + ++i), { ...post, ...change }, null, "createdAt"), 403, `제안: ${name}`);
is(await save(sid(98), { topic: s("quiz"), body: s("별명 항목이 없는 글") }, null, "createdAt"), 403, "제안: 항목 빠뜨리기");
is(await save(sid(99), post, null, false), 403, "제안: 올린 시각 빠뜨리기");
is(await save("suggestions/01012345678", post, null, "createdAt"), 403, "제안: 정하지 않은 글 번호");
is(await save(sid(4), { ...post, body: s("2002. 2004. 2008년과 2010.01.15-2011.12.31 자료, 2010 2011 2012년도 봐 주세요.") }, null, "createdAt"), 200, "제안: 연도·날짜 나열은 통과");
is(await save(sid(3), { ...post, body: s("2016, 2017, 2018년 결정을 비교해 주세요.\n\n헌법 제10조도요.") }, null, "createdAt"), 200, "제안: 연도와 조문 번호가 든 글은 통과");
for (const [who, auth] of Object.entries(outsiders)) is(await call("DELETE", "/" + sid(1), auth), 403, `${who}: 제안 지우기`);
is(await call("DELETE", "/" + sid(1), admin), 200, "관리자: 제안 지우기");
console.log(`규칙 시험 ${n}개 통과`);
