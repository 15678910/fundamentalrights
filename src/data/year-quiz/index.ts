// 연말 결산 퀴즈: 해마다 파일 하나(예: 2027.ts)를 만들고 아래 목록에 더한다.
// '침해'는 헌법재판소·법원·국가인권위원회가 판단한 사건만 넣는다.
import y2026 from "./2026";

/** 누구의 일이 문제 되었는지. 화면에는 이 순서대로 나온다. */
export const branches = [
  { name: "사법부", about: "법원의 재판 절차가 잘못됐다고 대법원이 바로잡은 사건" },
  { name: "행정부", about: "정부·경찰·검찰·교도소·군대의 일이 문제 된 사건(학교에서 생긴 일도 여기에 담았어요)" },
  { name: "입법부", about: "국회가 만든 법(또는 만들지 않은 법)이 문제 된 사건" },
] as const;

export type YearQuizBranch = (typeof branches)[number]["name"];

export interface YearQuizItem {
  branch: YearQuizBranch;
  question: string;
  options: string[];
  answer: number;
  explanation: string;
  /** 판단 기관이 침해했다고 본 기본권 */
  right: string;
  /** 판단 기관이 권리를 따로 밝히지 않았으면 "관련된 권리"로 적는다. 없으면 "침해된 기본권" */
  rightLabel?: string;
  /** 결정일 YYYY-MM-DD */
  decidedOn: string;
  source: { label: string; url: string };
}

/** 점수에 넣지 않는 특별 문제. 올해 '침해' 결정은 없지만 함께 생각해 볼 주제 */
export interface YearQuizBonus {
  question: string;
  options: string[];
  answer: number;
  points: { label: string; text: string }[];
  sources: { label: string; url: string }[];
  more?: { label: string; path: string };
}

export interface YearQuiz {
  year: number;
  /** 이 날짜까지 나온 결정을 담았다 */
  asOf: string;
  items: YearQuizItem[];
  bonus?: YearQuizBonus;
}

export const yearQuizzes: YearQuiz[] = [y2026];
