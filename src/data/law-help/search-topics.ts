import type { AudienceId } from "./types";

/** 검색 화면의 추천 주제. 누르면 검색어 칸에 들어간다. */
export const SEARCH_TOPICS: { audience: AudienceId; label: string; queries: string[] }[] = [
  { audience: "worker", label: "노동자", queries: ["임금", "퇴직금", "부당해고", "산업재해"] },
  { audience: "farmer", label: "농민", queries: ["농지", "농지 임대차", "농어업재해", "매매대금"] },
  { audience: "disabled", label: "장애인", queries: ["장애인차별", "장애인복지", "활동지원", "편의증진"] },
  { audience: "migrant", label: "이주민", queries: ["외국인근로자", "출입국관리", "난민", "다문화가족"] },
];
