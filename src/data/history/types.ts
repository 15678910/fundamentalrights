// 역사 속 기본권 자료의 모양. 확인한 출처가 없는 사실은 싣지 않는다.
export interface HistoryCase {
  id: string;
  region: "korea" | "world";
  era: "old" | "modern" | "now";
  /** 순서를 매길 때 쓰는 해. 기원전은 음수 */
  year: number;
  /** 화면에 보이는 때 */
  when: string;
  title: string;
  /** 초등학생도 읽을 수 있는 두세 문장 */
  easy: string;
  /** 더 알아보기 본문 */
  story: string;
  /** 한계, 다툼이 있는 점, 흔한 오해 */
  limit: string;
  /** 오늘의 헌법과 이어지는 점 */
  today: string;
  /** 토론 질문 */
  think: string;
  /** 관련 헌법 조문(제10조~제39조) */
  articles: number[];
  sources: { label: string; url: string }[];
}
