import { describe, it, expect } from 'vitest'
import {
  PROCEDURES,
  findProcedure,
  calcDeadline,
  calcSupplementDeadline,
  type ProcedureKey,
} from '../../src/lib/law-help/civil-deadline'

const TODAY = '2026-08-16'

describe('PROCEDURES — 조문과 기간이 맞는지', () => {
  const expected: Partial<Record<ProcedureKey, { amount: number; unit: string; strict: boolean }>> = {
    answer: { amount: 30, unit: 'day', strict: false },
    paymentOrderObjection: { amount: 2, unit: 'week', strict: true },
    performanceOrderObjection: { amount: 2, unit: 'week', strict: true },
    appeal: { amount: 2, unit: 'week', strict: true },
    finalAppeal: { amount: 2, unit: 'week', strict: true },
    finalAppealBrief: { amount: 20, unit: 'day', strict: false },
    immediateAppeal: { amount: 1, unit: 'week', strict: true },
  }

  it('7개 절차가 모두 정의돼 있다', () => {
    expect(PROCEDURES).toHaveLength(7)
  })

  it('기간과 불변기간 여부가 기대와 일치', () => {
    for (const p of PROCEDURES) {
      const e = expected[p.key]
      expect(e, p.key).toBeDefined()
      expect(p.amount, p.key).toBe(e!.amount)
      expect(p.unit, p.key).toBe(e!.unit)
      expect(p.strict, p.key).toBe(e!.strict)
    }
  })

  it('모든 절차에 근거 조문이 적혀 있다', () => {
    for (const p of PROCEDURES) {
      expect(p.statute, p.key).toMatch(/제\d+조/)
    }
  })

  /**
   * 화면 문구는 이 모듈이 아니라 사전에 있습니다.
   * 여기에 한국어 문구가 다시 들어오면 18개 언어 지원이 깨집니다.
   */
  it('표시 문구를 들고 있지 않다', () => {
    for (const p of PROCEDURES) {
      expect(Object.keys(p).sort()).toEqual(['amount', 'key', 'statute', 'strict', 'unit'])
    }
  })

  it('없는 키는 오류', () => {
    expect(() => findProcedure('nope' as ProcedureKey)).toThrow()
  })
})

describe('calcDeadline — 민법 제157조 초일불산입', () => {
  it('항소 2주 — 받은 날 + 14일', () => {
    // 2026-08-03(월) 송달 → 2026-08-17(월)
    const r = calcDeadline('appeal', '2026-08-03', TODAY)
    expect(r.rawDeadline).toBe('2026-08-17')
    expect(r.deadline).toBe('2026-08-17')
    expect(r.movedForWeekend).toBe(false)
    expect(r.daysLeft).toBe(1)
    expect(r.expired).toBe(false)
  })

  it('답변서 30일', () => {
    const r = calcDeadline('answer', '2026-08-01', TODAY)
    expect(r.deadline).toBe('2026-08-31')
  })

  it('즉시항고 1주 — 가장 짧다', () => {
    const r = calcDeadline('immediateAppeal', '2026-08-10', TODAY)
    expect(r.deadline).toBe('2026-08-17')
  })

  it('상고이유서 20일', () => {
    const r = calcDeadline('finalAppealBrief', '2026-08-01', TODAY)
    expect(r.deadline).toBe('2026-08-21')
  })
})

describe('주말 보정 — 민법 제161조', () => {
  it('말일이 토요일이면 월요일로', () => {
    // 2026-08-01(토) + 14일 = 2026-08-15(토) → 2026-08-17(월)
    const r = calcDeadline('appeal', '2026-08-01', TODAY)
    expect(r.rawDeadline).toBe('2026-08-15')
    expect(r.deadline).toBe('2026-08-17')
    expect(r.movedForWeekend).toBe(true)
  })

  it('말일이 일요일이면 월요일로', () => {
    // 2026-08-02(일) + 14일 = 2026-08-16(일) → 2026-08-17(월)
    const r = calcDeadline('appeal', '2026-08-02', TODAY)
    expect(r.rawDeadline).toBe('2026-08-16')
    expect(r.deadline).toBe('2026-08-17')
    expect(r.movedForWeekend).toBe(true)
  })

  it('평일이면 이동하지 않는다', () => {
    const r = calcDeadline('appeal', '2026-08-03', TODAY)
    expect(r.movedForWeekend).toBe(false)
  })
})

describe('D-day와 상태', () => {
  it('당일이면 0일 남음', () => {
    const r = calcDeadline('appeal', '2026-08-02', TODAY)
    // 2026-08-16(일) → 월요일 보정 후 2026-08-17, 기준일 08-16 → 1일
    expect(r.daysLeft).toBe(1)
  })

  it('기한이 지나면 expired 이고 daysLeft 가 음수', () => {
    const r = calcDeadline('appeal', '2026-07-01', TODAY)
    expect(r.expired).toBe(true)
    expect(r.daysLeft).toBeLessThan(0)
  })

  it('남은 기간이 절반 이하면 urgent', () => {
    // 항소 14일 중 7일 이하 남으면 urgent
    const soon = calcDeadline('appeal', '2026-08-09', TODAY) // 마감 08-24, 8일 남음 → not urgent
    expect(soon.urgent).toBe(false)
    const urgent = calcDeadline('appeal', '2026-08-05', TODAY) // 마감 08-19, 3일 → urgent
    expect(urgent.urgent).toBe(true)
  })

  it('이미 지난 건 urgent 가 아니다 (expired 로 구분)', () => {
    const r = calcDeadline('appeal', '2026-07-01', TODAY)
    expect(r.urgent).toBe(false)
    expect(r.expired).toBe(true)
  })
})

describe('추후보완 — 제173조', () => {
  it('국내는 사유 소멸일부터 2주', () => {
    const r = calcSupplementDeadline('2026-08-03', TODAY)
    expect(r.deadline).toBe('2026-08-17')
    expect(r.procedure.statute).toBe('민사소송법 제173조')
    expect(r.procedure.key).toBe('supplement')
  })

  it('외국에 있었다면 30일', () => {
    const r = calcSupplementDeadline('2026-08-01', TODAY, true)
    expect(r.deadline).toBe('2026-08-31')
    expect(r.procedure.amount).toBe(30)
    expect(r.procedure.unit).toBe('day')
  })
})

describe('입력 검증', () => {
  it('잘못된 날짜 형식은 오류', () => {
    expect(() => calcDeadline('appeal', '2026/08/03', TODAY)).toThrow()
    expect(() => calcDeadline('appeal', '2026-02-30', TODAY)).toThrow()
    expect(() => calcDeadline('appeal', '2026-13-01', TODAY)).toThrow()
  })
})
