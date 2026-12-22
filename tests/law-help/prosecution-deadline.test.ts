import { describe, it, expect } from 'vitest'
import {
  limitationYears,
  calcExpiry,
  canFileMotion,
  buildDeadlineReport,
  resolveLimitation,
  majorityDate,
  CRIME_PRESETS,
  type RouteKey,
  type DeadlineInput,
} from '../../src/lib/law-help/prosecution-deadline'

const base: DeadlineInput = { today: '2026-08-16', standing: '고소인' }

function route(input: DeadlineInput, key: RouteKey) {
  const r = buildDeadlineReport(input).routes.find(x => x.key === key)
  if (!r) throw new Error(`route ${key} 없음`)
  return r
}

describe('limitationYears — 제249조 제1항', () => {
  it('사형은 25년, 무기는 15년', () => {
    expect(limitationYears('death')).toBe(25)
    expect(limitationYears('life')).toBe(15)
  })

  it('장기 10년 이상은 10년', () => {
    expect(limitationYears(10)).toBe(10)
    expect(limitationYears(20)).toBe(10) // 개정 사기죄(20년 이하)도 10년
    expect(limitationYears(30)).toBe(10)
  })

  it('장기 10년 미만은 7년', () => {
    expect(limitationYears(9)).toBe(7)
    expect(limitationYears(7)).toBe(7)
  })

  /**
   * 가장 틀리기 쉬운 경계입니다.
   * "5년 이하의 징역"은 장기가 5년이므로 5호(장기 5년 "미만")가 아니라
   * 4호(장기 10년 "미만")에 해당해 7년입니다. 5년으로 계산하면 2년이 어긋납니다.
   */
  it('장기 5년은 5호가 아니라 4호 — 7년', () => {
    expect(limitationYears(5)).toBe(7)
    expect(limitationYears(4)).toBe(5)
  })

  it('장기 5년 미만은 5년', () => {
    expect(limitationYears(3)).toBe(5)
    expect(limitationYears(2)).toBe(5)
    expect(limitationYears(1)).toBe(5)
  })
})

describe('CRIME_PRESETS — 조회한 법정형과 시효가 맞는지', () => {
  const expected: Record<string, number> = {
    사기: 10,
    공갈: 10,
    '업무상 횡령·배임': 10,
    '횡령·배임': 7,
    절도: 7,
    상해: 7,
    존속상해: 10,
    폭행: 5,
    존속폭행: 7,
    '체포·감금': 7,
    협박: 5,
    '명예훼손 (사실 적시)': 5,
    '명예훼손 (허위 사실)': 7,
    모욕: 5,
    업무방해: 7,
    주거침입: 5,
    재물손괴: 5,
    // 성폭력범죄 — 아래 값은 제249조에 따른 "특례를 적용하기 전" 기간입니다.
    // 실제 만료일은 성폭력처벌법 제21조의 기산점 이동·연장·배제가 반영됩니다.
    강간: 10,
    강제추행: 10,
    '준강간·준강제추행': 10,
    '강간등 상해·치상': 15, // 무기형 포함 → 제250조에 따라 무거운 형 기준
    '미성년자 의제강간·의제추행': 10,
    '강간등 살인': 25, // 시효 자체는 배제되지만 제249조 매핑 값은 25년
    살인: 25, // 위와 같음 (형사소송법 제253조의2로 배제)
  }

  it('모든 프리셋의 시효가 기대값과 일치', () => {
    for (const p of CRIME_PRESETS) {
      expect(limitationYears(p.max), `${p.label} (${p.article})`).toBe(expected[p.label])
    }
  })

  it('프리셋 목록이 기대 표와 개수가 같다', () => {
    expect(CRIME_PRESETS.length).toBe(Object.keys(expected).length)
  })
})

describe('calcExpiry — 제252조 기산 + 제249조 기간', () => {
  it('첫날을 넣어 세므로 해당일의 전날이 만료일 (형사소송법 제66조 제1항 단서)', () => {
    // 사기(장기 20년 → 10년)
    expect(calcExpiry({ crimeEndDate: '2020-03-15', statutoryMax: 20 })).toBe('2030-03-14')
    // 폭행(장기 2년 → 5년)
    expect(calcExpiry({ crimeEndDate: '2020-03-15', statutoryMax: 2 })).toBe('2025-03-14')
  })

  it('윤년 2월 29일은 해당일이 없는 해의 말일로 만료', () => {
    // 2024-02-29 + 5년 → 2029년에는 2월 29일이 없음
    expect(calcExpiry({ crimeEndDate: '2024-02-29', statutoryMax: 2 })).toBe('2029-02-28')
  })

  it('만료일을 직접 지정하면 그 값을 그대로 쓴다', () => {
    expect(calcExpiry({ crimeEndDate: '2020-01-01', statutoryMax: 20, expiryOverride: '2031-12-31' })).toBe('2031-12-31')
  })

  it('입력이 부족하면 null', () => {
    expect(calcExpiry({ crimeEndDate: '2020-01-01' })).toBeNull()
    expect(calcExpiry({ statutoryMax: 5 })).toBeNull()
  })
})

describe('canFileMotion — 제260조 제1항', () => {
  it('고소인은 언제나 재정신청 가능', () => {
    expect(canFileMotion({ standing: '고소인' })).toBe(true)
  })

  it('고발인은 형법 제123~126조의 죄에 한정', () => {
    expect(canFileMotion({ standing: '고발인' })).toBe(false)
    expect(canFileMotion({ standing: '고발인', isAbuseOfAuthorityCrime: true })).toBe(true)
  })
})

describe('항고 — 공소청법 제57조 제1항 (30일)', () => {
  it('통지일 + 30일이 마감', () => {
    const r = route({ ...base, dispositionNoticeDate: '2026-08-01' }, 'appeal')
    expect(r.deadline).toBe('2026-08-31')
    expect(r.status).toBe('open')
    expect(r.daysLeft).toBe(15)
  })

  it('기한이 지나면 expired 로 남긴다 (목록에서 지우지 않는다)', () => {
    const r = route({ ...base, dispositionNoticeDate: '2026-06-01' }, 'appeal')
    expect(r.status).toBe('expired')
    expect(r.daysLeft).toBeLessThan(0)
  })

  it('통지일이 없으면 needInput', () => {
    expect(route(base, 'appeal').status).toBe('needInput')
  })
})

describe('재정신청 (항고기각 후) — 제260조 제3항 (10일)', () => {
  it('항고기각 통지일 + 10일', () => {
    const r = route({ ...base, appealDismissedDate: '2026-08-10' }, 'motionAfterAppealDismissed')
    expect(r.deadline).toBe('2026-08-20')
    expect(r.status).toBe('open')
  })

  it('고발인(일반 죄명)은 unavailable', () => {
    const r = route({ ...base, standing: '고발인', appealDismissedDate: '2026-08-10' }, 'motionAfterAppealDismissed')
    expect(r.status).toBe('unavailable')
  })
})

describe('3개월 무처분 — 제260조 제2항 제2호 / 공소청법 제57조 제3항 제2호', () => {
  it('아직 3개월이 안 지났으면 notYet, opensOn 을 알려준다', () => {
    const r = route({ ...base, appealDate: '2026-07-01' }, 'motionNoAction')
    expect(r.status).toBe('notYet')
    expect(r.opensOn).toBe('2026-10-01')
    expect(r.deadline).toBe('2026-10-12') // 10월 11일은 일요일
  })

  it('3개월이 지나면 open, 그 날부터 10일', () => {
    const r = route({ ...base, appealDate: '2026-05-10' }, 'motionNoAction')
    expect(r.opensOn).toBe('2026-08-10')
    expect(r.deadline).toBe('2026-08-20')
    expect(r.status).toBe('open')
  })

  it('재항고는 재정신청 가능자에게 열리지 않는다 (제57조 제3항 괄호)', () => {
    expect(route({ ...base, appealDate: '2026-05-10' }, 'reappealNoAction').status).toBe('unavailable')
  })

  it('재정신청 불가 지위에게는 재항고가 열리고 기한은 30일', () => {
    const r = route({ ...base, standing: '고발인', appealDate: '2026-05-10' }, 'reappealNoAction')
    expect(r.status).toBe('open')
    expect(r.opensOn).toBe('2026-08-10')
    expect(r.deadline).toBe('2026-09-09')
  })
})

describe('재정신청 (공소시효 임박) — 제260조 제2항 제3호', () => {
  it('만료 30일 전이 지나야 열리고, 마감은 만료일 전날', () => {
    // 만료 2026-09-01 → 30일 전은 2026-08-02, 오늘 08-16 이므로 열림
    const r = route({ ...base, expiryOverride: '2026-09-01' }, 'motionBeforeExpiry')
    expect(r.opensOn).toBe('2026-08-02')
    expect(r.deadline).toBe('2026-08-31')
    expect(r.status).toBe('open')
  })

  it('아직 만료가 멀면 notYet', () => {
    const r = route({ ...base, expiryOverride: '2030-01-01' }, 'motionBeforeExpiry')
    expect(r.status).toBe('notYet')
    expect(r.opensOn).toBe('2029-12-02')
  })

  it('다른 경로와 달리 10일이 아니라 만료일 전날이 마감', () => {
    const r = route({ ...base, expiryOverride: '2026-08-20' }, 'motionBeforeExpiry')
    expect(r.deadline).toBe('2026-08-19')
  })
})

describe('공소시효 경고', () => {
  it('만료가 지나면 expired 와 경고', () => {
    const rep = buildDeadlineReport({ ...base, expiryOverride: '2026-01-01' })
    expect(rep.expired).toBe(true)
    expect(rep.warnings.some(w => w.includes('이미 지난'))).toBe(true)
  })

  it('90일 이내면 임박 경고', () => {
    const rep = buildDeadlineReport({ ...base, expiryOverride: '2026-09-30' })
    expect(rep.expired).toBe(false)
    expect(rep.warnings.some(w => w.includes('임박'))).toBe(true)
  })

  it('국외도피 정지와 재정신청 정지는 항상 안내한다', () => {
    const rep = buildDeadlineReport(base)
    expect(rep.warnings.some(w => w.includes('국외'))).toBe(true)
    expect(rep.warnings.some(w => w.includes('제262조의4'))).toBe(true)
  })
})

describe('성폭력처벌법 제21조 — 공소시효 특례', () => {
  const rape = CRIME_PRESETS.find(c => c.label === '강간')!
  const indecent = CRIME_PRESETS.find(c => c.label === '강제추행')!
  const rapeMurder = CRIME_PRESETS.find(c => c.label === '강간등 살인')!
  const murder = CRIME_PRESETS.find(c => c.label === '살인')!

  it('성년 도달일은 생년월일 + 19년 — 민법 제4조', () => {
    expect(majorityDate('2005-06-10')).toBe('2024-06-10')
  })

  it('① 미성년자 피해면 성년에 달한 날부터 기산', () => {
    // 2010년생이 2020년에 피해 → 성년 2029-03-02 → 강간 시효 10년, 첫날 산입 → 2039-03-01
    const r = resolveLimitation({
      crimeEndDate: '2020-05-01',
      preset: rape,
      sexCrime: { victimBirthDate: '2010-03-02' },
    })
    expect(r.startMovedToMajority).toBe(true)
    expect(r.startDate).toBe('2029-03-02')
    expect(r.expiry).toBe('2039-03-01')
  })

  it('① 범행 당시 이미 성년이면 기산점을 옮기지 않는다', () => {
    const r = resolveLimitation({
      crimeEndDate: '2020-05-01',
      preset: rape,
      sexCrime: { victimBirthDate: '1990-03-02' },
    })
    expect(r.startMovedToMajority).toBe(false)
    expect(r.startDate).toBe('2020-05-01')
    expect(r.expiry).toBe('2030-04-30')
  })

  it('② 과학적 증거가 있으면 10년 연장', () => {
    const r = resolveLimitation({
      crimeEndDate: '2020-05-01',
      preset: indecent,
      sexCrime: { scientificEvidence: true },
    })
    expect(r.extendedByEvidence).toBe(true)
    expect(r.years).toBe(20) // 10 + 10
    expect(r.expiry).toBe('2040-04-30')
  })

  it('①과 ②는 함께 적용된다', () => {
    const r = resolveLimitation({
      crimeEndDate: '2020-05-01',
      preset: rape,
      sexCrime: { victimBirthDate: '2010-03-02', scientificEvidence: true },
    })
    expect(r.startDate).toBe('2029-03-02')
    expect(r.years).toBe(20)
    expect(r.expiry).toBe('2049-03-01')
  })

  it('③ 13세 미만·장애인 피해는 시효 배제 — ①②를 덮는다', () => {
    const r = resolveLimitation({
      crimeEndDate: '2020-05-01',
      preset: rape,
      sexCrime: { victimBirthDate: '2010-03-02', scientificEvidence: true, under13OrDisabled: true },
    })
    expect(r.excluded).toBe(true)
    expect(r.exclusionStatute).toBe('성폭력처벌법 제21조 제3항')
    expect(r.expiry).toBeNull()
  })

  it('③은 제3항 각 호의 죄에만 적용된다', () => {
    const fraud = CRIME_PRESETS.find(c => c.label === '사기')!
    const r = resolveLimitation({
      crimeEndDate: '2020-05-01',
      preset: fraud,
      sexCrime: { under13OrDisabled: true },
    })
    expect(r.excluded).toBe(false)
    expect(r.expiry).toBe('2030-04-30')
  })

  it('④ 강간등 살인은 죄명만으로 시효 배제', () => {
    const r = resolveLimitation({ crimeEndDate: '2010-01-01', preset: rapeMurder })
    expect(r.excluded).toBe(true)
    expect(r.exclusionStatute).toBe('성폭력처벌법 제21조 제4항 제1호')
  })

  it('살인죄는 형사소송법 제253조의2로 배제', () => {
    const r = resolveLimitation({ crimeEndDate: '2010-01-01', preset: murder })
    expect(r.excluded).toBe(true)
    expect(r.exclusionStatute).toBe('형사소송법 제253조의2')
  })

  it('성폭력 특례는 성폭력범죄에만 적용된다 (일반 죄명은 무시)', () => {
    const assault = CRIME_PRESETS.find(c => c.label === '폭행')!
    const r = resolveLimitation({
      crimeEndDate: '2020-05-01',
      preset: assault,
      sexCrime: { victimBirthDate: '2015-01-01', scientificEvidence: true },
    })
    expect(r.startMovedToMajority).toBe(false)
    expect(r.extendedByEvidence).toBe(false)
    expect(r.expiry).toBe('2025-04-30')
  })

  it('강간등 상해·치상은 무기형 기준으로 15년 (제250조)', () => {
    const injury = CRIME_PRESETS.find(c => c.label === '강간등 상해·치상')!
    expect(limitationYears(injury.max)).toBe(15)
  })

  it('시효가 배제되면 "공소시효 임박" 경로는 해당 없음', () => {
    const rep = buildDeadlineReport({ ...base, preset: rapeMurder, crimeEndDate: '2010-01-01' })
    const r = rep.routes.find(x => x.key === 'motionBeforeExpiry')!
    expect(r.status).toBe('unavailable')
    expect(rep.expired).toBe(false)
    expect(rep.warnings.some(w => w.includes('공소시효가 적용되지 않습니다'))).toBe(true)
  })
})

describe('재항고 (항고기각 후) — 공소청법 제57조 제3항 제1호 (30일)', () => {
  const accuser: DeadlineInput = { ...base, standing: '고발인' }

  it('항고기각 통지일 + 30일', () => {
    const r = route({ ...accuser, appealDismissedDate: '2026-08-10' }, 'reappealDismissed')
    expect(r.status).toBe('open')
    expect(r.deadline).toBe('2026-09-09')
  })

  it('30일이 지나면 expired', () => {
    expect(route({ ...accuser, appealDismissedDate: '2026-07-01' }, 'reappealDismissed').status).toBe('expired')
  })

  it('통지일이 없으면 needInput, 재정신청을 할 수 있으면 unavailable', () => {
    expect(route(accuser, 'reappealDismissed').status).toBe('needInput')
    expect(route({ ...base, appealDismissedDate: '2026-08-10' }, 'reappealDismissed').status).toBe('unavailable')
  })
})

describe('항고기각 결정을 받으면 3개월 무처분 경로는 닫힌다', () => {
  const dates = { appealDate: '2026-05-10', appealDismissedDate: '2026-08-12' }

  it('재정신청: 기각 통지부터 10일만 남는다', () => {
    const input = { ...base, ...dates }
    expect(route(input, 'motionNoAction')).toMatchObject({ status: 'unavailable', deadline: null })
    expect(route(input, 'motionAfterAppealDismissed').deadline).toBe('2026-08-24') // 8월 22일은 토요일
  })

  it('재항고: 기각 통지부터 30일만 남는다', () => {
    const input: DeadlineInput = { ...base, ...dates, standing: '고발인' }
    expect(route(input, 'reappealNoAction')).toMatchObject({ status: 'unavailable', deadline: null })
    expect(route(input, 'reappealDismissed').status).toBe('open')
  })
})

describe('주말에 끝나는 기간 — 형사소송법 제66조 제3항', () => {
  it('항고 마감이 토·일이면 다음 월요일', () => {
    expect(route({ ...base, dispositionNoticeDate: '2026-07-23' }, 'appeal').deadline).toBe('2026-08-24') // 8/22 토
    expect(route({ ...base, dispositionNoticeDate: '2026-07-24' }, 'appeal').deadline).toBe('2026-08-24') // 8/23 일
  })

  it('공소시효와 그 전날까지인 재정신청은 옮기지 않는다', () => {
    const input = { ...base, expiryOverride: '2026-08-30' } // 일요일
    expect(buildDeadlineReport(input).expiry).toBe('2026-08-30')
    expect(route(input, 'motionBeforeExpiry').deadline).toBe('2026-08-29')
  })
})

describe('2007년 12월 21일 개정 전 범죄 — 법률 제8730호 부칙 제3조', () => {
  it('현행 기간으로 만료일을 만들어 내지 않고 알린다', () => {
    const rep = buildDeadlineReport({ ...base, crimeEndDate: '2007-12-20', statutoryMax: 'death' })
    expect(rep.limitation.oldLaw).toBe(true)
    expect(rep.expiry).toBeNull()
    expect(rep.expired).toBe(false)
    expect(rep.routes.find(r => r.key === 'motionBeforeExpiry')!.status).toBe('notCalculated')
    expect(rep.warnings.some(w => w.includes('옛 공소시효'))).toBe(true)
  })

  it('시효 배제 죄명도 단정하지 않는다', () => {
    const r = resolveLimitation({ crimeEndDate: '1990-01-01', preset: CRIME_PRESETS.find(c => c.alwaysExcluded) })
    expect(r).toMatchObject({ oldLaw: true, excluded: false, expiry: null })
  })

  it('시행일부터는 현행 규정으로 계산한다', () => {
    const r = resolveLimitation({ crimeEndDate: '2007-12-21', statutoryMax: 'death' })
    expect(r).toMatchObject({ oldLaw: false, years: 25, expiry: '2032-12-20' })
  })
})

describe('미래 날짜', () => {
  it('오늘 이후 날짜가 있으면 알리고, 없으면 알리지 않는다', () => {
    const has = (i: DeadlineInput) => buildDeadlineReport(i).warnings.some(w => w.includes('오늘 이후'))
    expect(has({ ...base, dispositionNoticeDate: '2026-08-17' })).toBe(true)
    expect(has({ ...base, dispositionNoticeDate: '2026-08-16' })).toBe(false)
  })
})

describe('보고서 전체', () => {
  it('경로 6개를 항상 반환한다 (해당 없어도 지우지 않는다)', () => {
    expect(buildDeadlineReport(base).routes).toHaveLength(6)
    expect(buildDeadlineReport({ ...base, standing: '고발인' }).routes).toHaveLength(6)
  })

  it('잘못된 날짜 형식은 오류', () => {
    expect(() => buildDeadlineReport({ ...base, today: '2026/08/16' })).toThrow()
    expect(() => buildDeadlineReport({ ...base, expiryOverride: '2026-02-30' })).toThrow()
  })
})

describe('이미 항고한 경우', () => {
  const noticed = { ...base, today: '2026-12-22', dispositionNoticeDate: '2026-12-10' }
  it('항고를 다시 신청할 수 있다고 하지 않는다', () => {
    expect(route({ ...noticed, appealDate: '2026-12-12' }, 'appeal')).toMatchObject({ status: 'done', deadline: null })
    const r = route({ ...noticed, appealDate: '2026-12-12', appealDismissedDate: '2026-12-20' }, 'appeal')
    expect(r.status).toBe('done')
    expect(r.note).toContain('기각')
    expect(r.note).not.toContain('지난 뒤')
  })
  it('항고한 날이 미래면 항고 기한을 그대로 보여 준다', () => {
    expect(route({ ...noticed, appealDate: '2026-12-28' }, 'appeal')).toMatchObject({ status: 'open', deadline: '2027-01-11' })
  })
  it('기한이 지난 뒤 항고한 날짜면 알린다', () => {
    const late = { ...base, today: '2026-12-22', dispositionNoticeDate: '2026-10-01', appealDate: '2026-12-01' }
    expect(route(late, 'appeal').note).toContain('지난 뒤')
  })
})
