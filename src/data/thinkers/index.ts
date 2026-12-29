// 기본권과 사상가 자료 묶음. 한국은 korea.ts, 한국 밖의 동양은 east.ts, 서양은 west.ts에 적는다.
import { koreaThinkers, koreaLinks } from "./korea";
import { eastThinkers, eastLinks } from "./east";
import { westThinkers, westLinks } from "./west";
import type { Relation } from "./types";
export { thoughtQuestions } from "./questions";
export { nameMarker, foreignNames } from "./names";
export type { Thinker, ThoughtLink, Relation } from "./types";

export const thinkerRegions = [
  { key: "korea", name: "한국", full: "한국 사상가" },
  { key: "east", name: "동양", full: "동양 사상가(한국 밖의 아시아와 이슬람 세계)" },
  { key: "west", name: "서양", full: "서양 사상가" },
] as const;

export const relations: { key: Relation; name: string; desc: string }[] = [
  { key: "direct", name: "직접 영향", desc: "이 사람의 글이나 활동이 권리 선언, 헌법, 법률에 영향을 주었다고 자료가 설명해요. 어느 나라의 어떤 문서인지도 함께 적었어요." },
  { key: "later", name: "뒷날의 해석", desc: "훨씬 뒤의 학자나 법원, 시민운동이 이 생각을 끌어와 권리를 설명했어요. 그 사람이 직접 그 권리를 말한 것은 아니에요." },
  { key: "compare", name: "나란히 비교", desc: "영향을 주었다는 자료는 찾지 못했어요. 오늘의 권리와 닮은 점, 다른 점을 견주어 봐요." },
];

export const thinkers = [...koreaThinkers, ...eastThinkers, ...westThinkers];
const regionOf = new Map(thinkers.map((t) => [t.id, t.region]));
const order = thinkerRegions.map((r) => r.key as string);

/** 조문 차례, 같은 조문에서는 한국·동양·서양 차례 */
export const thoughtLinks = [...koreaLinks, ...eastLinks, ...westLinks].sort(
  (a, b) => a.article - b.article || order.indexOf(regionOf.get(a.thinker)!) - order.indexOf(regionOf.get(b.thinker)!),
);

export const linksOfArticle = (article: number) => thoughtLinks.filter((l) => l.article === article);
export const linksOfThinker = (id: string) => thoughtLinks.filter((l) => l.thinker === id);
export const thinkerOf = (id: string) => {
  const t = thinkers.find((x) => x.id === id);
  if (!t) throw new Error(`사상가 ${id}가 없습니다`);
  return t;
};
/** 외국인은 이름 뒤 괄호에 넣을 원어 이름, 한국인이거나 이름 안에 이미 원어가 있으면 빈 값 */
export const originalOf = (t: { region: string; name: string; original: string }) =>
  t.region === "korea" || t.name.includes("(") ? "" : `(${t.original})`;
export const relationOf = (key: Relation) => relations.find((r) => r.key === key)!;
