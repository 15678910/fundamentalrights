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
console.log(`규칙 시험 ${n}개 통과`);
