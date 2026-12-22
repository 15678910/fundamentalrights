/** 계산기 화면이 함께 쓰는 표기 */

export function formatWon(amount: number): string {
  return `${Math.round(amount).toLocaleString('ko-KR')}원`
}

/** 2027-01-10 → 2027년 1월 10일 */
export function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  return `${y}년 ${m}월 ${d}일`
}

/** 남은 날: 19 → D-19, 0 → D-DAY, -1 → D+1 */
export function formatDday(daysLeft: number): string {
  if (daysLeft === 0) return 'D-DAY'
  return daysLeft > 0 ? `D-${daysLeft}` : `D+${-daysLeft}`
}

/** 쓰는 사람의 오늘 날짜(현지 시각 기준) */
export function todayIso(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

/** "1,000,000원"처럼 적어도 숫자로 읽습니다. 숫자가 없으면 null */
export function parseAmount(raw: string): number | null {
  const digits = raw.replace(/[,\s원]/g, '')
  return /^\d{1,15}$/.test(digits) ? Number(digits) : null
}
