import { describe, it, expect } from 'vitest'
import { LIMITATIONS, calcLimitation, findLimitation } from '../../src/lib/law-help/limitation'

describe('소멸시효 항목', () => {
  it('id가 겹치지 않고 근거 조문이 있다', () => {
    const ids = LIMITATIONS.map((l) => l.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const l of LIMITATIONS) {
      expect(l.legalBasis).toMatch(/제\d+조/)
      expect(l.months).toBeGreaterThan(0)
    }
  })
  it('의료 과실은 안 날 3년과 행위일 10년으로 나뉜다', () => {
    expect(findLimitation('medical-known').months).toBe(36)
    expect(findLimitation('medical-occurred').months).toBe(120)
    expect(LIMITATIONS.some((l) => l.months === 60 && l.id.startsWith('medical'))).toBe(false)
  })
  it('없는 항목은 오류', () => {
    expect(() => findLimitation('nope')).toThrow()
  })
})

describe('만료일 계산', () => {
  it('임금 3년', () => {
    const r = calcLimitation('wage', '2024-01-10', '2026-12-22')
    expect(r.expiry).toBe('2027-01-11') // 01-10은 일요일
    expect(r.daysLeft).toBe(20)
    expect(r.expired).toBe(false)
  })
  it('마지막 날 당일은 아직 지나지 않았다', () => {
    expect(calcLimitation('wage', '2023-12-22', '2026-12-22')).toMatchObject({ daysLeft: 0, expired: false })
    expect(calcLimitation('wage', '2023-12-21', '2026-12-22')).toMatchObject({ daysLeft: -1, expired: true })
  })
  it('월말이 다음 달로 넘치지 않는다', () => {
    expect(calcLimitation('check', '2026-08-31', '2026-12-22').expiry).toBe('2027-03-01') // 02-28은 일요일
    expect(calcLimitation('check', '2027-08-31', '2026-12-22').expiry).toBe('2028-02-29')
  })
  it('윤년 2월 29일', () => {
    expect(calcLimitation('wage', '2024-02-29', '2026-12-22').expiry).toBe('2027-03-01') // 02-28은 일요일
  })
  it('잘못된 날짜는 오류', () => {
    expect(() => calcLimitation('wage', '2026-02-30', '2026-12-22')).toThrow()
    expect(() => calcLimitation('wage', '', '2026-12-22')).toThrow()
  })
})

describe('말일이 주말인 경우 (민법 제161조)', () => {
  it('토요일·일요일이면 월요일에 끝난다', () => {
    expect(calcLimitation('wage', '2023-12-19', '2026-12-21')).toMatchObject({ expiry: '2026-12-21', daysLeft: 0, expired: false })
    expect(calcLimitation('wage', '2023-12-20', '2026-12-22')).toMatchObject({ expiry: '2026-12-21', expired: true })
  })
})
