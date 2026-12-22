// 연말 결산 퀴즈: 해마다 파일 하나(예: 2027.ts)를 만들고 아래 목록에 더한다.
// '침해'는 헌법재판소·법원·국가인권위원회가 판단한 사건만 넣는다.
import y2026 from "./2026";

export interface YearQuizItem {
  question: string;
  options: string[];
  answer: number;
  explanation: string;
  /** 판단 기관이 침해했다고 본 기본권 */
  right: string;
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
