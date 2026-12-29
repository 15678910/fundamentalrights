// 기본권과 사상가를 잇는 자료의 모양. 확인한 출처가 없는 연결은 싣지 않는다.
export interface Source { label: string; url: string }

export interface Thinker {
  /** 주소에 쓰는 이름표(/thinkers#mengzi) */
  id: string;
  name: string;
  /** 원어 이름. 그리스·인도·아랍 이름은 로마자로 옮겨 적는다. 외국인은 화면에서 이름 뒤 괄호에 넣는다 */
  original: string;
  region: "korea" | "east" | "west";
  /** 순서를 매길 때 쓰는 해. 기원전은 음수 */
  sort: number;
  /** 화면에 보이는 때 */
  years: string;
  /** 초등학생도 읽을 수 있는 소개 */
  who: string;
  /** 비판받는 면, 시대의 한계 */
  limit: string;
  sources: Source[];
}

/** direct: 권리 선언·헌법·법률에 직접 영향 / later: 뒷날 사람들이 끌어와 풀이 / compare: 영향은 확인되지 않아 견주기만 함 */
export type Relation = "direct" | "later" | "compare";

export interface ThoughtLink {
  thinker: string;
  /** 헌법 조문(제10조~제39조) */
  article: number;
  relation: Relation;
  work: string;
  place: string;
  /** 저작권이 끝난 원문만 짧게 */
  quote?: string;
  /** 쉬운 말로 풀어 쓴 생각 */
  idea: string;
  /** 오늘의 권리와 다른 점 */
  gap: string;
  /** 왜 이 관계로 표시했는지 */
  why: string;
  /** 원문을 직접 보지 못했을 때, 무엇으로 확인했는지 */
  check?: string;
  sources: Source[];
}
