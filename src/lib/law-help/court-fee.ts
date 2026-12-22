/**
 * 소장·항소장·상고장 인지액 계산
 *
 * 근거 조문 (국가법령정보센터 원문 대조, 2026-12-22):
 *   민사소송 등 인지법 제2조 제1항  소가 구간별 비율
 *   같은 조 제2항                 1천원 미만이면 1천원, 100원 미만은 버림
 *   제3조                         항소장은 제2조 금액의 1.5배, 상고장은 2배
 *   제16조                        전자소송으로 내면 10분의 9
 *
 * 실제로 낼 금액은 법원이 정한 소가에 따라 달라질 수 있습니다.
 */

export type CourtLevel = 'first' | 'appeal' | 'supreme'

/** 비율은 소수 오차를 피하려고 1만분율로 적습니다. (45 = 0.45%) */
const TIERS = [
  { max: 10_000_000, per10k: 50, base: 0 },
  { max: 100_000_000, per10k: 45, base: 5_000 },
  { max: 1_000_000_000, per10k: 40, base: 55_000 },
  { max: Number.POSITIVE_INFINITY, per10k: 35, base: 555_000 },
]

const MIN_FEE = 1_000
const ROUND_DOWN_UNIT = 100

/** 1.5배·2배를 정수로 계산하려고 10배 값으로 적습니다. */
const MULTIPLIER_X10: Record<CourtLevel, number> = { first: 10, appeal: 15, supreme: 20 }

export function calculateCourtFee(claimAmount: number, level: CourtLevel = 'first'): number {
  if (!Number.isFinite(claimAmount) || claimAmount <= 0) return 0
  const tier = TIERS.find((t) => claimAmount <= t.max)!
  const raw = (claimAmount * tier.per10k) / 10_000 + tier.base
  // 제2조의 금액(최소액·끝수 처리 포함)을 먼저 정한 뒤 제3조의 배수를 곱합니다.
  const base = Math.max(MIN_FEE, Math.floor(raw / ROUND_DOWN_UNIT) * ROUND_DOWN_UNIT)
  return (base * MULTIPLIER_X10[level]) / 10
}

/** 전자소송으로 낼 때의 금액 (제16조) */
export function electronicFilingFee(fee: number): number {
  return Math.floor((fee * 9) / 10)
}
