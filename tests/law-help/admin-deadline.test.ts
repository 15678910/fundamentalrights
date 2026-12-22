import { describe, it, expect } from 'vitest'
import {
  buildAdminDeadlineReport,
  appealHasNoTimeLimit,
  suitHasNoTimeLimit,
  findPreset,
  DISPOSITION_PRESETS,
  type AdminDeadlineInput,
} from '../../src/lib/law-help/admin-deadline'

/** 기본 입력 — 각 테스트에서 필요한 값만 덮어씁니다. */
function input(over: Partial<AdminDeadlineInput> = {}): AdminDeadlineInput {
  return { today: '2026-03-01', kind: 'general', claimType: 'revocation', ...over }
}

function routeOf(report: ReturnType<typeof buildAdminDeadlineReport>, key: 'adminAppeal' | 'suit') {
  const found = report.routes.find(r => r.key === key)
  if (!found) throw new Error(`경로가 없습니다: ${key}`)
  return found
}

describe('행정심판 청구기간 — 행정심판법 제27조', () => {
  it('안 날부터 90일을 계산한다 (제1항)', () => {
    const r = routeOf(buildAdminDeadlineReport(input({ knownDate: '2026-01-01' })), 'adminAppeal')
    expect(r.deadline).toBe('2026-04-01')
    expect(r.binding).toBe('known90')
  })

  it('있었던 날부터 180일은 한도로만 보여 주고 마감일로 내세우지 않는다 (제3항)', () => {
    const r = routeOf(buildAdminDeadlineReport(input({ dispositionDate: '2026-01-01' })), 'adminAppeal')
    expect(r.status).toBe('needStart')
    expect(r.deadline).toBeNull()
    expect(r.limits.map(l => [l.key, l.date])).toEqual([['disposition180', '2026-06-30']])
  })

  /**
   * 두 한도가 동시에 돌아갑니다. 하나만 보여주면 이미 지난 기한을
   * 남았다고 착각하게 되므로, 먼저 오는 날이 마감이어야 합니다.
   */
  it('90일과 180일 중 먼저 오는 날이 마감이다', () => {
    // 처분일 훨씬 뒤에 알게 된 경우 — 180일이 먼저 옵니다.
    const late = routeOf(
      buildAdminDeadlineReport(input({ dispositionDate: '2026-01-01', knownDate: '2026-05-01' })),
      'adminAppeal',
    )
    expect(late.deadline).toBe('2026-06-30')
    expect(late.binding).toBe('disposition180')

    // 통지를 바로 받은 경우 — 90일이 먼저 옵니다.
    const prompt = routeOf(
      buildAdminDeadlineReport(input({ dispositionDate: '2026-01-01', knownDate: '2026-01-01' })),
      'adminAppeal',
    )
    expect(prompt.deadline).toBe('2026-04-01')
    expect(prompt.binding).toBe('known90')
  })

  it('두 한도를 모두 돌려준다 — 하나만 보이면 오해를 부른다', () => {
    const r = routeOf(
      buildAdminDeadlineReport(input({ dispositionDate: '2026-01-01', knownDate: '2026-01-01' })),
      'adminAppeal',
    )
    expect(r.limits.map(l => l.key).sort()).toEqual(['disposition180', 'known90'])
  })

  it('기간을 알리지 않은 경우 90일이 걸리지 않고 180일만 남는다 (제6항)', () => {
    const r = routeOf(
      buildAdminDeadlineReport(
        input({ dispositionDate: '2026-01-01', knownDate: '2026-01-01', periodNotNotified: true }),
      ),
      'adminAppeal',
    )
    expect(r.limits.map(l => l.key)).toEqual(['disposition180'])
    expect(r.deadline).toBe('2026-06-30')
    expect(buildAdminDeadlineReport(input({ knownDate: '2026-01-01', periodNotNotified: true })).warnings).toContain(
      'notNotified',
    )
  })

  it('더 긴 기간으로 잘못 알린 경우 그 기간을 적용한다 (제5항)', () => {
    const r = routeOf(
      buildAdminDeadlineReport(input({ knownDate: '2026-01-01', noticedPeriodDays: 120 })),
      'adminAppeal',
    )
    expect(r.deadline).toBe('2026-05-01')
    expect(r.binding).toBe('noticed')
  })

  it('90일보다 짧게 알린 경우에는 제5항이 적용되지 않는다', () => {
    // 제5항은 "긴 기간으로 잘못 알린 경우"만 다룹니다. 짧게 알렸다고
    // 이용자의 기간이 줄어들면 안 됩니다.
    const r = routeOf(
      buildAdminDeadlineReport(input({ knownDate: '2026-01-01', noticedPeriodDays: 30 })),
      'adminAppeal',
    )
    expect(r.deadline).toBe('2026-04-01')
    expect(r.binding).toBe('known90')
  })

  it('기한이 지나면 expired 로 남긴다 — 목록에서 빼지 않는다', () => {
    const r = routeOf(
      buildAdminDeadlineReport(input({ today: '2026-06-01', knownDate: '2026-01-01' })),
      'adminAppeal',
    )
    expect(r.status).toBe('expired')
    expect(r.daysLeft).toBeLessThan(0)
  })

  it('날짜가 없으면 needInput 이다', () => {
    expect(routeOf(buildAdminDeadlineReport(input()), 'adminAppeal').status).toBe('needInput')
  })
})

describe('행정소송 제소기간 — 행정소송법 제20조', () => {
  it('안 날부터 90일과 있은 날부터 1년 중 먼저 오는 날이 마감이다', () => {
    const r = routeOf(
      buildAdminDeadlineReport(input({ knownDate: '2026-01-01', dispositionDate: '2026-01-01' })),
      'suit',
    )
    expect(r.deadline).toBe('2026-04-01')
    expect(r.binding).toBe('known90')
    expect(r.limits.map(l => l.key).sort()).toEqual(['disposition1y', 'known90'])
  })

  /**
   * 심판을 거치면 기산점이 통째로 바뀝니다(제20조 제1항 단서).
   * 처분일을 그대로 쓰면 이미 지난 것으로 잘못 나옵니다.
   */
  it('심판을 거친 경우 재결서 송달일부터 기산한다 (제1항 단서)', () => {
    const r = routeOf(
      buildAdminDeadlineReport(
        input({
          knownDate: '2025-01-01',
          dispositionDate: '2025-01-01',
          wentThroughAppeal: true,
          rulingServedDate: '2026-02-01',
          rulingDate: '2026-01-25',
        }),
      ),
      'suit',
    )
    expect(r.deadline).toBe('2026-05-04')
    expect(r.binding).toBe('ruling90')
    // 처분일 기준 한도는 더 이상 쓰이지 않습니다.
    expect(r.limits.map(l => l.key).sort()).toEqual(['ruling1y', 'ruling90'])
  })

  it('심판을 거친 경우 1년 한도는 재결이 있은 날부터다 (제2항 괄호)', () => {
    const r = routeOf(
      buildAdminDeadlineReport(
        input({ wentThroughAppeal: true, rulingDate: '2026-01-25' }),
      ),
      'suit',
    )
    // 송달일을 모르면 90일이 먼저 끝날 수 있으므로 한도로만 보여 줍니다.
    expect(r.status).toBe('needStart')
    expect(r.limits.map(l => [l.key, l.date])).toEqual([['ruling1y', '2027-01-25']])
  })
})

/**
 * 심판과 소송에서 부작위의 취급이 정반대입니다. 이 비대칭을 놓치면
 * 부작위 사건 이용자가 소송에도 기한이 없다고 믿게 됩니다.
 */
describe('무효확인 · 부작위 — 심판과 소송의 비대칭', () => {
  it('행정심판은 무효확인·부작위 모두 기간 제한이 없다 (제27조 제7항)', () => {
    expect(appealHasNoTimeLimit('nullity')).toBe(true)
    expect(appealHasNoTimeLimit('inaction')).toBe(true)
    expect(appealHasNoTimeLimit('revocation')).toBe(false)
  })

  it('행정소송은 무효확인만 기간이 없고 부작위에는 있다 (제38조)', () => {
    expect(suitHasNoTimeLimit('nullity')).toBe(true)
    // 제38조 제2항이 제20조를 준용하므로 부작위위법확인소송에는 제소기간이 있습니다.
    expect(suitHasNoTimeLimit('inaction')).toBe(false)
  })

  it('부작위는 심판만 noLimit 이고 소송은 기한이 계산된다', () => {
    const report = buildAdminDeadlineReport(
      input({ claimType: 'inaction', wentThroughAppeal: true, rulingServedDate: '2026-02-01' }),
    )
    expect(routeOf(report, 'adminAppeal').status).toBe('noLimit')
    expect(routeOf(report, 'suit').status).toBe('open')
    expect(routeOf(report, 'suit').deadline).toBe('2026-05-04')
  })

  it('무효확인은 심판·소송 모두 noLimit 이다', () => {
    const report = buildAdminDeadlineReport(input({ claimType: 'nullity', knownDate: '2020-01-01' }))
    expect(routeOf(report, 'adminAppeal').status).toBe('noLimit')
    expect(routeOf(report, 'suit').status).toBe('noLimit')
  })

  it('심판을 거치지 않은 부작위 소송은 기산점 주의를 남긴다', () => {
    // 부작위위법확인소송의 기산점은 판례 영역이라 자동화하지 않습니다.
    const report = buildAdminDeadlineReport(input({ claimType: 'inaction' }))
    expect(report.warnings).toContain('inactionSuitStart')
  })

  /**
   * "자동 계산하지 않았다"고 안내하면서 화면에 날짜를 찍으면 모순입니다.
   * 부작위에는 다툴 처분 자체가 없어 처분일을 기산점으로 쓸 수 없으므로,
   * 심판을 거치지 않았으면 아예 계산하지 않습니다.
   */
  it('심판을 거치지 않은 부작위 소송은 날짜를 만들어 내지 않는다', () => {
    const suit = routeOf(
      buildAdminDeadlineReport(
        input({ claimType: 'inaction', knownDate: '2026-01-01', dispositionDate: '2026-01-01' }),
      ),
      'suit',
    )
    expect(suit.status).toBe('outOfScope')
    expect(suit.deadline).toBeNull()
    expect(suit.limits).toEqual([])
  })

  it('심판을 거친 부작위 소송은 재결서 송달일로 계산한다', () => {
    // 재결서 송달일이라는 확정된 기산점이 생기므로 계산할 수 있습니다.
    const suit = routeOf(
      buildAdminDeadlineReport(
        input({ claimType: 'inaction', wentThroughAppeal: true, rulingServedDate: '2026-02-01' }),
      ),
      'suit',
    )
    expect(suit.status).toBe('open')
    expect(suit.deadline).toBe('2026-05-04')
  })
})

describe('필요적 전치', () => {
  it('운전면허는 재결을 거치지 않으면 소송을 낼 수 없다 (도로교통법 제142조)', () => {
    const report = buildAdminDeadlineReport(input({ kind: 'driversLicense', knownDate: '2026-01-01' }))
    expect(report.mandatoryPreAppeal).toBe(true)
    expect(report.mandatoryPreAppealStatute).toBe('도로교통법 제142조')
    expect(report.warnings).toContain('mandatoryPreAppeal')
  })

  it('일반 처분은 임의적 전치다 (행정소송법 제18조 제1항)', () => {
    const report = buildAdminDeadlineReport(input({ knownDate: '2026-01-01' }))
    expect(report.mandatoryPreAppeal).toBe(false)
    expect(report.warnings).not.toContain('mandatoryPreAppeal')
  })

  it('공무원 징계는 소청심사를 거쳐야 한다 (국가공무원법 제16조 제1항)', () => {
    expect(findPreset('publicOfficer').preAppealStatute).toBe('국가공무원법 제16조 제1항')
  })
})

/**
 * 국세·관세는 「행정심판법」 적용이 배제됩니다(국세기본법 제56조 제1항).
 * 90일/180일을 그대로 대입하면 틀린 날짜가 나옵니다.
 */
describe('국세 · 관세 — 행정심판법 적용 배제', () => {
  it('180일 한도를 붙이지 않는다', () => {
    const r = routeOf(
      buildAdminDeadlineReport(input({ kind: 'tax', knownDate: '2026-01-01', dispositionDate: '2026-01-01' })),
      'adminAppeal',
    )
    expect(r.limits.map(l => l.key)).toEqual(['known90'])
    expect(r.deadline).toBe('2026-04-01')
  })

  it('근거 조문이 국세기본법으로 바뀐다', () => {
    const report = buildAdminDeadlineReport(input({ kind: 'tax', knownDate: '2026-01-01' }))
    expect(report.outsideAdminAppealAct).toBe(true)
    expect(report.altStatute).toBe('국세기본법 제61조 제1항 · 제68조 제1항')
    expect(report.warnings).toContain('outsideAct')
  })

  it('무효확인이어도 제27조 제7항을 적용하지 않는다', () => {
    // 제7항은 「행정심판법」의 규정이므로, 적용이 배제된 처분에는 쓸 수 없습니다.
    const r = routeOf(
      buildAdminDeadlineReport(input({ kind: 'tax', claimType: 'nullity', knownDate: '2026-01-01' })),
      'adminAppeal',
    )
    expect(r.status).not.toBe('noLimit')
  })
})

describe('데이터 규칙', () => {
  it('프리셋이 표시 문구를 들고 있지 않다', () => {
    // 데이터 모듈이 한국어를 소유하면 18개 언어 지원이 불가능해집니다.
    // 조문 인용만 예외입니다 — 번역하면 대조가 불가능해집니다.
    for (const p of DISPOSITION_PRESETS) {
      expect(Object.keys(p).sort()).toEqual([
        'adminAppealActApplies',
        'altStatute',
        'appealDays',
        'key',
        'mandatoryPreAppeal',
        'preAppealStatute',
        'suitAfterStatute',
      ])
    }
  })

  it('주의사항을 키로만 돌려준다', () => {
    const report = buildAdminDeadlineReport(input({ knownDate: '2026-01-01' }))
    for (const w of report.warnings) {
      expect(w).toMatch(/^[a-zA-Z]+$/)
    }
  })

  it('잘못된 날짜 형식은 예외를 던진다', () => {
    expect(() => buildAdminDeadlineReport(input({ knownDate: '2026-13-01' }))).toThrow()
    expect(() => buildAdminDeadlineReport(input({ knownDate: '2026-02-30' }))).toThrow()
  })
})
