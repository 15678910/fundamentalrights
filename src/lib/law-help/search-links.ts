/** 국가법령정보센터(law.go.kr) 검색 결과로 가는 주소. 서버와 인증키를 쓰지 않습니다. */

const ORIGIN = 'https://www.law.go.kr'

export const MAX_QUERY = 60

export function normalizeQuery(raw: string): string {
  const cleaned = raw.replace(/[\s\u0000-\u001f\u007f]+/g, ' ').trim()
  // 이모지 같은 두 칸짜리 글자가 반으로 잘리지 않도록 글자 단위로 자릅니다.
  return Array.from(cleaned).slice(0, MAX_QUERY).join('').trim()
}

export function lawSearchUrl(query: string): string {
  return `${ORIGIN}/lsSc.do?query=${encodeURIComponent(query)}`
}

export function caseSearchUrl(query: string): string {
  return `${ORIGIN}/precSc.do?query=${encodeURIComponent(query)}`
}

/** 법령 이름으로 바로 여는 주소 */
export function lawUrl(name: string): string {
  return `${ORIGIN}/${encodeURIComponent('법령')}/${encodeURIComponent(name)}`
}
