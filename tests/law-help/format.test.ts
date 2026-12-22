import { describe, it, expect } from 'vitest'
import { formatDate, formatDday, formatWon, parseAmount, todayIso } from '../../src/lib/law-help/format'

describe('표기', () => {
  it('금액·날짜·남은 날', () => {
    expect(formatWon(1234567)).toBe('1,234,567원')
    expect(formatDate('2027-01-10')).toBe('2027년 1월 10일')
    expect([19, 0, -1].map(formatDday)).toEqual(['D-19', 'D-DAY', 'D+1'])
  })
  it('현지 날짜를 쓴다', () => {
    expect(todayIso(new Date(2026, 0, 5, 0, 30))).toBe('2026-01-05')
  })
  it('금액 입력', () => {
    expect(parseAmount('1,000,000원')).toBe(1_000_000)
    expect(parseAmount('')).toBeNull()
    expect(parseAmount('-5')).toBeNull()
    expect(parseAmount('백만')).toBeNull()
  })
})
