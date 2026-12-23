/** 제안 글의 입력 검사와 저장소 응답 읽기. 화면 코드와 관리자 방이 함께 쓴다. */
import { limits, topics } from "../data/suggestions";

export interface Draft { topic: string; body: string; name: string }
/** nickname은 이름 승인 절차가 생기기 전에 올라온 글에만 있다. 새 글의 이름은 승인 뒤 honor에 올라간다. */
export interface Post { id: string; topic: string; body: string; nickname: string; createdAt: string }
export interface Honor { id: string; name: string }
/** 운영자가 글에 단 "이렇게 반영했어요" 소식. id는 글 번호와 같다. */
export interface Reply { id: string; body: string; updatedAt: string }

// 휴대전화·이메일·링크가 든 글은 받지 않는다. 저장 규칙의 noContact와 같은 기준이다.
const contact = [
  /(?<![0-9０-９])[0０][1１][016789０１６７８９]([-._ ()－–—]{0,3}[0-9０-９]){7,8}/,
  /(?<![0-9０-９])0(2|[3-6][1-5]|70)[-. ]{1,3}[0-9]{3,4}[-. ]{1,3}[0-9]{4}/,
  /\+82[-. ()]{0,3}0?1[016789]/,
  /[A-Za-z0-9._%+-]+ *[@＠] *[A-Za-z0-9.-]+\.[A-Za-z]{2,}/,
  /https?:\/\/|www\./i,
  /[a-z0-9-]+\.(com|net|org|kr|me|ly|gg|io|co)(?![a-z])/i,
];
const hidden = /[\u202A-\u202E\u2066-\u2069]/; // 글자 방향을 뒤집는 문자
const invisible = /[\u200B-\u200F\u2060\uFEFF]/; // 이름에는 못 쓴다(그림 문자가 있는 글 내용은 괜찮다)

const length = (s: string) => [...s].length; // 저장 규칙처럼 글자 수로 센다

/** 올릴 수 없으면 그 까닭을, 올릴 수 있으면 null을 돌려준다. */
export function problem({ topic, body, name }: Draft): string | null {
  if (!topics.some((t) => t.id === topic)) return "어느 부분에 대한 제안인지 골라 주세요.";
  if (length(body.trim()) < limits.bodyMin) return `제안을 ${limits.bodyMin}자 이상 적어 주세요.`;
  if (length(body) > limits.bodyMax) return `제안은 ${limits.bodyMax}자까지 적을 수 있어요.`;
  if (length(name) > limits.nameMax) return `이름은 ${limits.nameMax}자까지예요.`;
  if (/운영자|관리자|admin/i.test(name)) return "이름에는 '운영자', '관리자'를 쓸 수 없어요.";
  if (hidden.test(body) || hidden.test(name) || invisible.test(name)) return "보이지 않는 특수문자가 있어요. 직접 다시 적어 주세요.";
  if (contact.some((re) => re.test(body) || re.test(name))) return "전화번호, 이메일, 인터넷 주소는 빼고 적어 주세요. 모두가 보는 곳이에요.";
  return null;
}

type Row = { document?: { name: string; fields: Record<string, { stringValue?: string; timestampValue?: string }> } };

/** 저장소의 runQuery 응답에서 글만 뽑는다. */
export function toPosts(rows: unknown): Post[] {
  if (!Array.isArray(rows)) return [];
  return (rows as Row[]).flatMap(({ document }) => {
    if (!document) return [];
    const f = document.fields;
    return [{
      id: document.name.split("/").pop()!,
      topic: f.topic?.stringValue ?? "etc",
      body: f.body?.stringValue ?? "",
      nickname: f.nickname?.stringValue ?? "",
      createdAt: f.createdAt?.timestampValue ?? "",
    }];
  });
}

/** 새 글부터. after(마지막으로 읽은 글)를 주면 그다음부터 읽는다. 같은 시각의 글은 문서 이름으로 가른다. */
export function listQuery(after?: { createdAt: string; name: string }) {
  return {
    structuredQuery: {
      from: [{ collectionId: "suggestions" }],
      orderBy: ["createdAt", "__name__"].map((fieldPath) => ({ field: { fieldPath }, direction: "DESCENDING" })),
      limit: limits.page,
      ...(after ? { startAt: { values: [{ timestampValue: after.createdAt }, { referenceValue: after.name }], before: false } } : {}),
    },
  };
}

/** 나눠 받은 글 하나만 읽는다(30개씩 읽는 목록의 뒤쪽에 있어도 찾는다). */
export function postQuery(name: string) {
  return {
    structuredQuery: {
      from: [{ collectionId: "suggestions" }],
      where: { fieldFilter: { field: { fieldPath: "__name__" }, op: "EQUAL", value: { referenceValue: name } } },
      limit: 1,
    },
  };
}

/** 화면에 보이는 글의 반영 소식만 읽는다(한 번에 30개까지). 읽기 수를 아낀다. */
export function repliesQuery(names: string[]) {
  return {
    structuredQuery: {
      from: [{ collectionId: "replies" }],
      where: { fieldFilter: { field: { fieldPath: "__name__" }, op: "IN", value: { arrayValue: { values: names.map((referenceValue) => ({ referenceValue })) } } } },
      limit: limits.page,
    },
  };
}

/** 올리기 전 검사. 저장 규칙이 거절할 글을 알아듣는 말로 먼저 알려 준다. */
export function replyProblem(body: string): string | null {
  if (!body.trim()) return "반영한 내용을 적어 주세요.";
  if (body.length > limits.replyMax) return `${limits.replyMax}자까지 쓸 수 있습니다.`;
  if (hidden.test(body)) return "글자 방향을 바꾸는 숨은 문자가 들어 있습니다. 지우고 다시 올려 주세요.";
  return null;
}

export function toReplies(rows: unknown): Reply[] {
  if (!Array.isArray(rows)) return [];
  return (rows as Row[]).flatMap(({ document }) =>
    document ? [{ id: document.name.split("/").pop()!, body: document.fields.body?.stringValue ?? "", updatedAt: document.fields.updatedAt?.timestampValue ?? "" }] : []);
}

/** 나눈 주소(?post=글번호)에서 글 번호를 읽는다. 화면이 만든 20자리 모양만 받는다. */
export function sharedId(search: string): string | null {
  const id = new URLSearchParams(search).get("post") ?? "";
  return /^[0-9a-f]{20}$/.test(id) ? id : null;
}

/** 카카오톡 미리보기에는 글 내용이 안 뜨므로, 함께 보내는 글에 반영한 내용을 담는다. */
export const shareText = (reply: string) => `✅ 제안을 반영했어요: ${reply}`;

/** 승인된 이름: 최근에 승인한 것부터. */
export function honorQuery() {
  return {
    structuredQuery: {
      from: [{ collectionId: "honor" }],
      orderBy: [{ field: { fieldPath: "approvedAt" }, direction: "DESCENDING" }],
      limit: limits.honor,
    },
  };
}

export function toHonor(rows: unknown): Honor[] {
  if (!Array.isArray(rows)) return [];
  return (rows as Row[]).flatMap(({ document }) =>
    document ? [{ id: document.name.split("/").pop()!, name: document.fields.name?.stringValue ?? "" }] : []);
}

/** 명예의 전당: 같은 이름은 한 번만 적고 승인된 제안 수를 센다. */
export function hall(list: Honor[]): { name: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const { name } of list) counts.set(name, (counts.get(name) ?? 0) + 1);
  return [...counts].map(([name, count]) => ({ name, count }));
}
