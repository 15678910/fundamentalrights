import { describe, it, expect } from 'vitest'
import { calculateCourtFee, electronicFilingFee } from '../../src/lib/law-help/court-fee'

describe('1심 인지액 — 민사소송 등 인지법 제2조', () => {
  it('0 이하이거나 숫자가 아니면 0', () => {
    expect(calculateCourtFee(0)).toBe(0)
    expect(calculateCourtFee(-5)).toBe(0)
    expect(calculateCourtFee(Number.NaN)).toBe(0)
    expect(calculateCourtFee(Number.POSITIVE_INFINITY)).toBe(0)
  })
  it('1천원 미만이면 1천원', () => {
    expect(calculateCourtFee(100_000)).toBe(1_000)
    expect(calculateCourtFee(1)).toBe(1_000)
  })
  it('100원 미만은 버린다', () => {
    expect(calculateCourtFee(1_234_567)).toBe(6_100) // 6,172.8
  })
  it.each([
    [10_000_000, 50_000],
    [30_000_000, 140_000],
    [100_000_000, 455_000],
    [200_000_000, 855_000],
    [1_000_000_000, 4_055_000],
    [2_000_000_000, 7_555_000],
  ])('소가 %i원 → %i원', (claim, fee) => {
    expect(calculateCourtFee(claim)).toBe(fee)
  })
  it('구간 경계에서 금액이 튀지 않는다', () => {
    for (const b of [10_000_000, 100_000_000, 1_000_000_000]) {
      expect(calculateCourtFee(b + 100)).toBeGreaterThanOrEqual(calculateCourtFee(b))
      expect(calculateCourtFee(b + 100) - calculateCourtFee(b)).toBeLessThanOrEqual(100)
    }
  })
})

describe('항소·상고 — 제3조: 제2조 금액의 1.5배 · 2배', () => {
  it('최소 금액을 먼저 정한 뒤 배수를 곱한다', () => {
    expect(calculateCourtFee(100_000, 'appeal')).toBe(1_500)
    expect(calculateCourtFee(100_000, 'supreme')).toBe(2_000)
  })
  it('소가 3천만원', () => {
    expect(calculateCourtFee(30_000_000, 'appeal')).toBe(210_000)
    expect(calculateCourtFee(30_000_000, 'supreme')).toBe(280_000)
  })
})

describe('전자소송 — 제16조: 10분의 9', () => {
  it('10% 줄어든다', () => {
    expect(electronicFilingFee(140_000)).toBe(126_000)
    expect(electronicFilingFee(1_000)).toBe(900)
    expect(electronicFilingFee(0)).toBe(0)
  })
})
