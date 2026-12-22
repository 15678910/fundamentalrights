import { describe, expect, it } from 'vitest'
import {
  buildWageClaimReport,
  checkTripleDamage,
  itemExpiry,
  prescriptionCutoff,
  PRESCRIPTION_YEARS,
  SETTLEMENT_DAYS,
  type WageClaimInput,
} from '../../src/lib/law-help/wage-claim'

/**
 * 임금체불 계산기 테스트
 *
 * 가장 중요한 성질은 "시효가 임금별로 따로 간다"는 것입니다.
 * 이걸 하나의 만료일로 뭉뚱그리면 이용자가 살아 있는 청구를 포기하거나,
 * 이미 죽은 청구를 살아 있다고 믿게 됩니다. 그 두 방향 모두 테스트합니다.
 */

const base: WageClaimInput = { today: '2026-08-21', status: 'current' }

describe('소멸시효 — 근로기준법 제49조', () => {
  it('임금채권 시효는 3년이다', () => {
    expect(PRESCRIPTION_YEARS).toBe(3)
  })

  it('각 임금의 시효는 그 지급일부터 3년 뒤에 만료한다', () => {
    expect(itemExpiry('2023-08-21')).toBe('2026-08-21')
    expect(itemExpiry('2024-01-31')).toBe('2027-02-01') // 01-31은 일요일
  })

  it('3년 뒤 그 날짜가 없으면 그 달의 말일로 만료한다', () => {
    // 윤년 2월 29일 + 3년 → 2027-02-28
    expect(itemExpiry('2024-02-29')).toBe('2027-03-01') // 02-28은 일요일
  })

  it('오늘 기준 경계일은 3년 전 같은 날이다', () => {
    expect(prescriptionCutoff('2026-08-21')).toBe('2023-08-21')
  })

  it('오래된 임금은 시효가 지나고 최근 임금은 살아 있다 — 같은 사건이라도 갈린다', () => {
    const report = buildWageClaimReport({
      ...base,
      items: [
        { dueDate: '2022-05-10' }, // 4년 전 — 지났다
        { dueDate: '2023-01-10' }, // 3년 반 전 — 지났다
        { dueDate: '2026-03-10' }, // 최근 — 살아 있다
      ],
    })

    expect(report.items.map(i => i.status)).toEqual(['expired', 'expired', 'alive'])
  })

  it('시효가 지난 임금도 목록에서 지우지 않는다 — "없다"와 "놓쳤다"는 다르다', () => {
    const report = buildWageClaimReport({ ...base, items: [{ dueDate: '2020-01-01' }] })

    expect(report.items).toHaveLength(1)
    expect(report.items[0]?.status).toBe('expired')
    expect(report.warnings).toContain('someExpired')
  })

  it('만료가 90일 이내로 남으면 urgent 로 구분한다', () => {
    // 2023-10-01 지급분 → 2026-10-01 만료, 오늘(2026-08-21) 기준 41일 남음
    const report = buildWageClaimReport({ ...base, items: [{ dueDate: '2023-10-01' }] })

    expect(report.items[0]?.status).toBe('urgent')
    expect(report.items[0]?.daysLeft).toBe(41)
    expect(report.warnings).toContain('urgentItems')
  })

  it('만료 당일은 아직 지나지 않은 것으로 본다', () => {
    const report = buildWageClaimReport({ ...base, items: [{ dueDate: '2023-08-21' }] })

    expect(report.items[0]?.daysLeft).toBe(0)
    expect(report.items[0]?.status).toBe('urgent')
  })

  it('오래된 임금부터 보여 준다 — 시효가 급한 순서다', () => {
    const report = buildWageClaimReport({
      ...base,
      items: [{ dueDate: '2026-03-10' }, { dueDate: '2024-01-10' }, { dueDate: '2025-06-10' }],
    })

    expect(report.items.map(i => i.dueDate)).toEqual(['2024-01-10', '2025-06-10', '2026-03-10'])
  })

  it('시효가 임금별로 진행한다는 안내는 항상 나온다', () => {
    expect(buildWageClaimReport(base).warnings).toContain('prescriptionPerItem')
  })
})

describe('금품 청산 — 근로기준법 제36조', () => {
  it('청산 기한은 14일이다', () => {
    expect(SETTLEMENT_DAYS).toBe(14)
  })

  it('퇴직일부터 14일 뒤가 기한이다', () => {
    const report = buildWageClaimReport({
      today: '2026-08-21',
      status: 'resigned',
      resignDate: '2026-08-20',
    })

    expect(report.settlementDue).toBe('2026-09-03')
    expect(report.settlementOverdue).toBe(false)
    expect(report.settlementDaysLeft).toBe(13)
  })

  it('14일이 지나면 위반 상태로 표시한다', () => {
    const report = buildWageClaimReport({
      today: '2026-08-21',
      status: 'resigned',
      resignDate: '2026-07-01',
    })

    expect(report.settlementOverdue).toBe(true)
    expect(report.warnings).toContain('settlementDue')
  })

  it('합의로 연장할 수 있다는 단서를 함께 알린다 — 제36조 단서', () => {
    const report = buildWageClaimReport({
      today: '2026-08-21',
      status: 'resigned',
      resignDate: '2026-08-20',
    })

    expect(report.warnings).toContain('settlementExtendable')
  })

  it('재직 중이면 청산 기한이 없다 — 제36조는 퇴직·사망이 요건이다', () => {
    const report = buildWageClaimReport({ ...base, status: 'current' })

    expect(report.settlementDue).toBeNull()
    expect(report.settlementDaysLeft).toBeNull()
    expect(report.settlementOverdue).toBe(false)
    expect(report.warnings).not.toContain('settlementDue')
  })

  it('퇴직이라 해도 퇴직일을 모르면 날짜를 지어내지 않는다', () => {
    const report = buildWageClaimReport({ today: '2026-08-21', status: 'resigned' })

    expect(report.settlementDue).toBeNull()
    expect(report.warnings).not.toContain('settlementExtendable')
  })
})

describe('3배 손해배상 — 근로기준법 제43조의8', () => {
  it('1년간 미지급이 3개월 이상이면 제2호를 충족한다', () => {
    expect(checkTripleDamage({ ...base, unpaidMonthsInYear: 3 }).monthsRuleMet).toBe(true)
    expect(checkTripleDamage({ ...base, unpaidMonthsInYear: 2 }).monthsRuleMet).toBe(false)
  })

  it('미지급 총액이 3개월분 통상임금 이상이면 제3호를 충족한다', () => {
    const met = checkTripleDamage({
      ...base,
      items: [{ dueDate: '2026-05-10', amount: 3_000_000 }, { dueDate: '2026-06-10', amount: 3_000_000 }],
      threeMonthsOrdinaryWage: 6_000_000,
    })

    expect(met.totalUnpaid).toBe(6_000_000)
    expect(met.amountRuleMet).toBe(true)
  })

  it('총액이 모자라면 제3호를 충족하지 않는다', () => {
    const notMet = checkTripleDamage({
      ...base,
      items: [{ dueDate: '2026-06-10', amount: 2_000_000 }],
      threeMonthsOrdinaryWage: 6_000_000,
    })

    expect(notMet.amountRuleMet).toBe(false)
    expect(notMet.anyObjectiveRuleMet).toBe(false)
  })

  it('시효가 지난 임금과 아직 받을 날이 오지 않은 임금은 총액에서 뺀다', () => {
    const report = buildWageClaimReport({
      ...base,
      items: [
        { dueDate: '2020-01-10', amount: 5_000_000 },
        { dueDate: '2026-06-10', amount: 2_000_000 },
        { dueDate: '2099-01-10', amount: 5_000_000 },
      ],
      threeMonthsOrdinaryWage: 6_000_000,
    })

    expect(report.triple).toMatchObject({ totalUnpaid: 2_000_000, amountRuleMet: false, someAmountsLeftOut: true })
    expect(report.items.map(i => i.status)).toEqual(['expired', 'alive', 'notDue'])
    expect(report.warnings).toContain('futureDate')
  })

  it('시행일(2025-10-23) 전 임금이 총액에 들어 있으면 알린다', () => {
    const at = (dueDate: string) =>
      buildWageClaimReport({ ...base, items: [{ dueDate, amount: 9 }], threeMonthsOrdinaryWage: 9 }).warnings
    expect(at('2025-10-22')).toContain('tripleDamageEffective')
    expect(at('2025-10-23')).not.toContain('tripleDamageEffective')
  })

  it('금액을 입력하지 않으면 총액을 추측하지 않는다', () => {
    const check = checkTripleDamage({ ...base, items: [{ dueDate: '2026-06-10' }] })

    expect(check.totalUnpaid).toBeNull()
    expect(check.amountRuleMet).toBe(false)
  })

  it('"명백한 고의"(제1호)는 판단하지 않고 그 사실을 알린다', () => {
    const report = buildWageClaimReport({ ...base, unpaidMonthsInYear: 4 })

    expect(report.warnings).toContain('tripleDamage')
    // 요건을 갖췄다고 단정하지 않도록, 고의 판단은 별도 안내로 함께 붙입니다.
    expect(report.warnings).toContain('tripleDamageIntent')
  })

  it('요건을 못 갖추면 3배 배상을 언급하지 않는다 — 헛된 기대를 만들지 않는다', () => {
    const report = buildWageClaimReport({ ...base, unpaidMonthsInYear: 1 })

    expect(report.warnings).not.toContain('tripleDamage')
    expect(report.warnings).not.toContain('tripleDamageIntent')
  })
})

describe('반드시 함께 알려야 하는 것', () => {
  it('반의사불벌이라는 점을 알린다 — 제109조 제2항', () => {
    // 합의하면 처벌을 구할 수 없게 됩니다. 합의 전에 알아야 하는 정보입니다.
    expect(buildWageClaimReport(base).warnings).toContain('consentToPunish')
  })

  it('내용증명만으로는 시효가 중단되지 않는다는 점을 알린다 — 민법 제174조', () => {
    expect(buildWageClaimReport(base).warnings).toContain('demandNeedsSuit')
  })

  it('진정을 이유로 불이익을 줄 수 없다는 점을 알린다 — 제104조 제2항', () => {
    // 이주노동자가 진정을 망설이는 가장 큰 이유입니다.
    expect(buildWageClaimReport(base).warnings).toContain('retaliationBanned')
  })

  it('지연이자와 대지급금을 안내한다 — 제37조, 임금채권보장법', () => {
    const warnings = buildWageClaimReport(base).warnings
    expect(warnings).toContain('delayInterest')
    expect(warnings).toContain('guaranteeFund')
  })

  it('공휴일을 반영하지 않았다는 점을 밝힌다', () => {
    expect(buildWageClaimReport(base).warnings).toContain('holidays')
  })

  it('경고에 중복이 없다', () => {
    const warnings = buildWageClaimReport({
      ...base,
      status: 'resigned',
      resignDate: '2026-01-01',
      items: [{ dueDate: '2020-01-01' }, { dueDate: '2023-10-01' }],
      unpaidMonthsInYear: 5,
    }).warnings

    expect(new Set(warnings).size).toBe(warnings.length)
  })
})

describe('입력 검증', () => {
  it('형식이 틀린 날짜는 거부한다', () => {
    expect(() => buildWageClaimReport({ ...base, today: '2026/08/21' })).toThrow()
    expect(() => itemExpiry('26-08-21')).toThrow()
  })

  it('존재하지 않는 날짜는 거부한다', () => {
    expect(() => itemExpiry('2026-02-30')).toThrow()
    expect(() => itemExpiry('2026-13-01')).toThrow()
  })
})

describe('데이터 규칙', () => {
  it('경고는 표시 문구가 아니라 키로만 돌려준다', () => {
    // 이 모듈이 한국어 문장을 들고 있으면 다국어 화면에서 한국어가 새어 나옵니다.
    const report = buildWageClaimReport({
      ...base,
      status: 'resigned',
      resignDate: '2026-01-01',
      items: [{ dueDate: '2020-01-01' }],
      unpaidMonthsInYear: 5,
    })

    for (const key of report.warnings) {
      expect(key).toMatch(/^[a-z][A-Za-z]*$/)
    }
  })
})

describe('주말 이월 (민법 제161조)', () => {
  it('시효 말일이 주말이면 월요일까지 살아 있다', () => {
    const at = (today: string) =>
      buildWageClaimReport({ today, status: 'current', items: [{ dueDate: '2021-01-07' }] }).items[0]
    expect(at('2024-01-08')).toMatchObject({ expiry: '2024-01-08', daysLeft: 0, status: 'urgent' }) // 01-07 일요일
    expect(at('2024-01-09').status).toBe('expired')
  })

  it('경계일은 항목별 판정과 언제나 일치한다', () => {
    for (let i = 0; i < 1500; i++) {
      const today = new Date(Date.UTC(2023, 11, 1 + i)).toISOString().slice(0, 10)
      const cutoff = prescriptionCutoff(today)
      const before = new Date(Date.parse(cutoff) - 86_400_000).toISOString().slice(0, 10)
      expect(itemExpiry(cutoff) >= today).toBe(true)
      expect(itemExpiry(before) < today).toBe(true)
    }
  })

  it('14일 지급 기한도 주말이면 월요일이 된다', () => {
    const r = buildWageClaimReport({ today: '2024-01-08', status: 'resigned', resignDate: '2023-12-23' })
    expect(r).toMatchObject({ settlementDue: '2024-01-08', settlementOverdue: false }) // 01-06 토요일
  })
})

describe('3배 배상 시행일 안내 — 개월 수 요건만 갖춘 경우', () => {
  const warn = (items: { dueDate: string }[]) =>
    buildWageClaimReport({ today: '2026-12-22', status: 'current', unpaidMonthsInYear: 3, items }).warnings

  it('금액이 없어도 시행 전 임금이 있으면 알린다', () => {
    expect(warn([{ dueDate: '2025-01-10' }, { dueDate: '2025-02-10' }])).toContain('tripleDamageEffective')
  })
  it('날짜를 하나도 적지 않으면 알 수 없으므로 알린다', () => {
    expect(warn([])).toContain('tripleDamageEffective')
  })
  it('모두 시행 뒤 임금이면 알리지 않는다', () => {
    expect(warn([{ dueDate: '2026-10-12' }])).not.toContain('tripleDamageEffective')
  })
})
