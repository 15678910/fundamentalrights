// 역사 속 기본권 자료 묶음. 우리 역사는 korea.ts, 세계사는 world.ts에 적는다.
import { korea } from "./korea";
import { world } from "./world";
export type { HistoryCase } from "./types";

export const regions = [
  { key: "korea", name: "우리 역사" },
  { key: "world", name: "세계사" },
] as const;

export const eras = [
  { key: "old", name: "근대 이전" },
  { key: "modern", name: "근대" },
  { key: "now", name: "현대" },
] as const;

export const historyCases = [...korea, ...world];
