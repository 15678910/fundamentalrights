// '생각의 세 걸음'의 자료 모양과 저장 기록 다루기. 화면과 분리해 시험할 수 있게 둔다.
export type AnswerId = "yes" | "no" | "unsure";

export const ANSWERS: { id: AnswerId; label: string }[] = [
  { id: "yes", label: "네" },
  { id: "no", label: "아니요" },
  { id: "unsure", label: "모르겠어요" },
];

export interface Source { label: string; url: string }
export interface ThinkChoice {
  id: string;
  label: string;
  q1: string;                    // 뜻 묻기
  q2: string;                    // 다른 경우를 놓고 묻기
  q3: Record<AnswerId, string>;  // q2의 답에 따라 이어지는 질문
  example: string;               // 이 선택을 한 사람의 이유(예시)
}
export interface ThinkTopic {
  slug: string;
  title: string;
  summary: string;
  notice?: string;               // 진행 중인 사건이라는 안내 등
  situation: string[];
  facts?: { asOf: string; items: { text: string; source: Source }[] };
  choices: ThinkChoice[];
  newFact?: string;              // 생각을 흔드는 새로운 사실
  sides?: { label: string; points: string[]; sources: Source[] }[];
  historyNote?: string;
  words?: { term: string; meaning: string }[];  // 어려운 낱말 풀이
  sidesNote?: string;
  duties?: { title: string; intro: string; items: { text: string; article: string }[]; note: string; source: Source };  // 그 자리가 맡은 일(사람이 아니라 자리 설명)
  otherView?: { text: string; source: Source };   // 두 쪽 어느 하나가 아닌 의견
  history?: { year: string; title: string; text: string; question: string; source: Source }[];
  reflectQuestion: string;
  constitution: { quotes: { label: string; text: string }[]; note: string; links: { label: string; href: string }[] };
  agreeLabel: string;
  help?: string;
}

export interface ThinkRecord {
  step?: number;
  start?: string;
  why?: string;
  q1?: string;
  a2?: AnswerId;
  q3?: string;
  q4?: string;
  agree?: string;
  now?: string;
  nowWhy?: string;
}

const TEXT_KEYS = ["why", "q1", "q3", "q4", "agree", "nowWhy"] as const;

/** 저장된 글을 안전하게 읽는다. 깨졌거나 지금 주제와 맞지 않으면 처음부터 시작한다. */
export function parseRecord(raw: string | null, choiceIds: string[]): ThinkRecord {
  if (!raw) return {};
  let data: unknown;
  try { data = JSON.parse(raw); } catch { return {}; }
  if (!data || typeof data !== "object" || Array.isArray(data)) return {};
  const src = data as Record<string, unknown>;
  if (typeof src.start === "string" && !choiceIds.includes(src.start)) return {};

  const out: ThinkRecord = {};
  if (typeof src.step === "number") out.step = src.step;
  if (typeof src.start === "string") out.start = src.start;
  if (typeof src.now === "string" && choiceIds.includes(src.now)) out.now = src.now;
  if (ANSWERS.some((a) => a.id === src.a2)) out.a2 = src.a2 as AnswerId;
  for (const k of TEXT_KEYS) if (typeof src[k] === "string") out[k] = src[k] as string;
  return out;
}

export function otherExamples(topic: ThinkTopic, chosenId: string): { label: string; text: string }[] {
  return topic.choices.filter((c) => c.id !== chosenId).map((c) => ({ label: c.label, text: c.example }));
}
