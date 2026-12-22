/**
 * 불기소 대응 기한 계산 — 항고 · 재항고 · 재정신청 · 공소시효
 *
 * 왜 계산기가 필요한가:
 *   한 사건에 기한이 동시에 여러 개 돌아갑니다. 항고 30일, 무처분 3개월,
 *   재정신청 10일, 공소시효 만료 30일 전, 그리고 만료일 자체.
 *   이 중 하나만 놓쳐도 되돌릴 수 없고, 특히 공소시효가 지나면
 *   어떤 절차로도 처벌을 구할 수 없습니다.
 *
 * 근거 조문 (2026-10-02 시행 기준, 국가법령정보 API 원문 대조 완료):
 *   형사소송법 제249조   공소시효의 기간
 *   형사소송법 제250조   두 개 이상의 형과 시효기간 — 무거운 형 기준
 *   형사소송법 제251조   가중·감경하지 않은 형 기준
 *   형사소송법 제252조   시효는 범죄행위가 종료한 때부터 진행
 *   형사소송법 제253조   시효의 정지 (공소제기 / 국외도피)
 *   형사소송법 제253조의2 살인죄 공소시효 배제
 *   형사소송법 제260조   재정신청 — 제2항 각 호가 항고 전치의 예외
 *   형사소송법 제262조의4 재정신청이 있으면 재정결정 확정까지 시효 정지
 *   공소청법     제57조   항고·재항고 (2026-10-02 검찰청법 폐지에 따른 승계)
 *
 * objection-rules.ts 와 날짜 유틸이 겹치지만 공유하지 않습니다.
 * 그 파일은 헤더에 "외부 의존이 없는 순수 함수로 유지한다"고 못박아 둔
 * 안전 임계 모듈이라, 새 기능 때문에 의존을 끼워 넣지 않습니다.
 */

// ─────────────────────────────────────────────────────────────
// 날짜 유틸 — 타임존 영향을 받지 않도록 UTC 기준으로만 계산합니다.
// ─────────────────────────────────────────────────────────────

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/

interface Ymd {
  y: number
  m: number // 1-12
  d: number
}

function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate()
}

function parseDate(iso: string): Ymd {
  const match = DATE_RE.exec(iso)
  if (!match) throw new Error(`날짜 형식이 올바르지 않습니다 (YYYY-MM-DD): ${iso}`)
  const y = Number(match[1])
  const m = Number(match[2])
  const d = Number(match[3])
  if (m < 1 || m > 12) throw new Error(`존재하지 않는 월입니다: ${iso}`)
  if (d < 1 || d > daysInMonth(y, m)) throw new Error(`존재하지 않는 날짜입니다: ${iso}`)
  return { y, m, d }
}

function toUTC({ y, m, d }: Ymd): number {
  return Date.UTC(y, m - 1, d)
}

function format({ y, m, d }: Ymd): string {
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

function addDays(ymd: Ymd, days: number): Ymd {
  const dt = new Date(toUTC(ymd) + days * 86_400_000)
  return { y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate() }
}

function diffDays(a: Ymd, b: Ymd): number {
  return Math.round((toUTC(b) - toUTC(a)) / 86_400_000)
}

/**
 * 민법 제157조(초일불산입) + 제160조(역에 의한 계산)에 따른 기간 만료일.
 * 통지일에 그대로 개월/년을 더한 날짜가 만료일이 되고,
 * 최종월에 해당일이 없으면 그 달의 말일로 만료합니다.
 */
function addMonths(start: Ymd, months: number): Ymd {
  const total = start.m - 1 + months
  const y = start.y + Math.floor(total / 12)
  const m = (total % 12) + 1
  return { y, m, d: Math.min(start.d, daysInMonth(y, m)) }
}

/**
 * 공소시효가 끝나는 날 — 형사소송법 제66조 제1항 단서.
 * 시효는 첫날을 1일로 세므로(초일산입) 해당일의 전날이 마지막 날입니다.
 * 최종월에 해당일이 없으면 그 달의 말일로 끝납니다.
 * 마지막 날이 토요일·공휴일이어도 늘어나지 않습니다(같은 조 제3항 단서).
 */
function limitationExpiry(start: Ymd, years: number): Ymd {
  const same = addMonths(start, years * 12)
  return same.d === start.d ? addDays(same, -1) : same
}

/**
 * "○일 이내" 형태의 기간 만료일. 초일불산입이므로 기산일 + 일수.
 *
 * 말일이 토요일·일요일이면 다음 월요일에 끝납니다(형사소송법 제66조 제3항,
 * 민법 제161조). 공소시효에는 적용되지 않으므로 limitationExpiry 와 섞지 않습니다.
 */
function addDaysForPeriod(start: Ymd, days: number): Ymd {
  const end = addDays(start, days)
  const weekday = new Date(toUTC(end)).getUTCDay()
  if (weekday === 6) return addDays(end, 2)
  if (weekday === 0) return addDays(end, 1)
  return end
}

/**
 * 공소시효 기간을 늘린 개정(법률 제8730호)의 시행일.
 * 그 전에 범한 죄에는 종전 규정이 적용됩니다(같은 법 부칙 제3조).
 */
export const LIMITATION_REFORM_DATE = '2007-12-21'

// ─────────────────────────────────────────────────────────────
// 공소시효 — 형사소송법 제249조
// ─────────────────────────────────────────────────────────────

/** 법정형의 장기. 자유형은 연 단위, 사형·무기는 별도 기호. */
export type StatutoryMax = number | 'death' | 'life'

/**
 * 법정형의 장기로부터 공소시효 기간(년)을 구합니다 — 제249조 제1항.
 *
 * 경계에 주의가 필요합니다. "장기 5년 이하의 징역"은 5년이므로
 * 5호(장기 5년 "미만")가 아니라 4호(장기 10년 "미만")에 해당해 7년입니다.
 * 이 경계를 틀리면 2년이 어긋납니다.
 */
export function limitationYears(max: StatutoryMax): number {
  if (max === 'death') return 25 // 1호
  if (max === 'life') return 15 // 2호
  if (max >= 10) return 10 // 3호 — 장기 10년 이상
  if (max >= 5) return 7 // 4호 — 장기 10년 미만
  return 5 // 5호 — 장기 5년 미만 (자격정지·벌금형만인 죄는 별도, 아래 주석 참조)
  // 6호(장기 5년 이상 자격정지 3년)·7호(구류·과료 등 1년)는 이 계산기가
  // 다루는 고소 사건 범위에서 사실상 나오지 않아 넣지 않았습니다.
}

export interface CrimePreset {
  /** 화면 표시용 이름 */
  label: string
  /** 근거 조문 */
  article: string
  /** 법정형 원문 (국가법령정보 API 대조 완료) */
  penalty: string
  /** 법정형의 장기 */
  max: StatutoryMax
  /** 별도 확인이 필요한 사정 */
  caution?: string
  /** 성폭력범죄 — 성폭력처벌법 제21조 특례가 적용됩니다 */
  sexCrime?: boolean
  /**
   * 성폭력처벌법 제21조 제3항 각 호에 포함되는 죄인지.
   * 13세 미만·장애인 피해인 경우 공소시효가 배제됩니다.
   */
  excludedIfUnder13OrDisabled?: boolean
  /** 죄명 자체로 공소시효가 배제되는 경우 (제21조 제4항, 형사소송법 제253조의2) */
  alwaysExcluded?: boolean
  /** 배제 근거 */
  exclusionStatute?: string
}

/**
 * 고소 사건에서 자주 나오는 죄명입니다.
 * 법정형은 형법 원문을 조회해 옮겼습니다(시행일 2026-09-13 기준).
 * 목록에 없는 죄명은 화면에서 직접 입력할 수 있습니다.
 */
export const CRIME_PRESETS: CrimePreset[] = [
  {
    label: '사기',
    article: '형법 제347조',
    penalty: '20년 이하의 징역 또는 5천만원 이하의 벌금',
    max: 20,
    caution:
      '이득액이 5억원 이상이면 「특정경제범죄 가중처벌 등에 관한 법률」이 적용되어 법정형과 공소시효가 달라집니다.',
  },
  { label: '공갈', article: '형법 제350조', penalty: '10년 이하의 징역 또는 2천만원 이하의 벌금', max: 10 },
  {
    label: '업무상 횡령·배임',
    article: '형법 제356조',
    penalty: '10년 이하의 징역 또는 3천만원 이하의 벌금',
    max: 10,
    caution: '이득액이 5억원 이상이면 특정경제범죄가중처벌법이 적용될 수 있습니다.',
  },
  { label: '횡령·배임', article: '형법 제355조', penalty: '5년 이하의 징역 또는 1천500만원 이하의 벌금', max: 5 },
  { label: '절도', article: '형법 제329조', penalty: '6년 이하의 징역 또는 1천만원 이하의 벌금', max: 6 },
  { label: '상해', article: '형법 제257조 제1항', penalty: '7년 이하의 징역, 10년 이하의 자격정지 또는 1천만원 이하의 벌금', max: 7 },
  { label: '존속상해', article: '형법 제257조 제2항', penalty: '10년 이하의 징역 또는 1천500만원 이하의 벌금', max: 10 },
  {
    label: '폭행',
    article: '형법 제260조 제1항',
    penalty: '2년 이하의 징역, 500만원 이하의 벌금, 구류 또는 과료',
    max: 2,
    caution: '피해자가 처벌을 원하지 않는다는 의사를 밝히면 공소를 제기할 수 없는 죄입니다(제260조 제3항).',
  },
  { label: '존속폭행', article: '형법 제260조 제2항', penalty: '5년 이하의 징역 또는 700만원 이하의 벌금', max: 5 },
  { label: '체포·감금', article: '형법 제276조 제1항', penalty: '5년 이하의 징역 또는 700만원 이하의 벌금', max: 5 },
  {
    label: '협박',
    article: '형법 제283조 제1항',
    penalty: '3년 이하의 징역, 500만원 이하의 벌금, 구류 또는 과료',
    max: 3,
    caution: '피해자가 처벌을 원하지 않는다는 의사를 밝히면 공소를 제기할 수 없는 죄입니다(제283조 제3항).',
  },
  { label: '명예훼손 (사실 적시)', article: '형법 제307조 제1항', penalty: '2년 이하의 징역이나 금고 또는 500만원 이하의 벌금', max: 2 },
  { label: '명예훼손 (허위 사실)', article: '형법 제307조 제2항', penalty: '5년 이하의 징역, 10년 이하의 자격정지 또는 1천만원 이하의 벌금', max: 5 },
  { label: '모욕', article: '형법 제311조', penalty: '1년 이하의 징역이나 금고 또는 200만원 이하의 벌금', max: 1 },
  { label: '업무방해', article: '형법 제314조 제1항', penalty: '5년 이하의 징역 또는 1천500만원 이하의 벌금', max: 5 },
  { label: '주거침입', article: '형법 제319조 제1항', penalty: '3년 이하의 징역 또는 500만원 이하의 벌금', max: 3 },
  { label: '재물손괴', article: '형법 제366조', penalty: '3년 이하의 징역 또는 700만원 이하의 벌금', max: 3 },

  // ── 성폭력범죄 — 성폭력처벌법 제21조의 특례가 적용됩니다.
  //    기산점 이동·기간 연장·시효 배제가 모두 있어, 일반 죄명과 계산이 달라집니다.
  {
    label: '강간',
    article: '형법 제297조',
    penalty: '3년 이상의 유기징역',
    max: 30, // 유기징역의 상한(형법 제42조) → 장기 10년 이상 → 시효 10년
    sexCrime: true,
    excludedIfUnder13OrDisabled: true,
  },
  {
    label: '강제추행',
    article: '형법 제298조',
    penalty: '10년 이하의 징역 또는 1천500만원 이하의 벌금',
    max: 10,
    sexCrime: true,
    excludedIfUnder13OrDisabled: true,
  },
  {
    label: '준강간·준강제추행',
    article: '형법 제299조',
    penalty: '제297조·제298조의 예에 의함',
    max: 30,
    sexCrime: true,
    excludedIfUnder13OrDisabled: true,
    caution: '준강제추행인 경우 제298조의 예에 따라 장기 10년으로 계산해야 합니다. 화면의 값은 준강간(제297조) 기준입니다.',
  },
  {
    label: '강간등 상해·치상',
    article: '형법 제301조',
    penalty: '무기 또는 5년 이상의 징역',
    max: 'life', // 제250조 — 두 개 이상의 형은 무거운 형 기준 → 무기 → 시효 15년
    sexCrime: true,
    excludedIfUnder13OrDisabled: true,
  },
  {
    label: '미성년자 의제강간·의제추행',
    article: '형법 제305조',
    penalty: '제297조·제298조 등의 예에 의함',
    max: 30,
    sexCrime: true,
    excludedIfUnder13OrDisabled: true,
  },
  {
    label: '강간등 살인',
    article: '형법 제301조의2',
    penalty: '사형 또는 무기징역',
    max: 'death',
    sexCrime: true,
    alwaysExcluded: true,
    exclusionStatute: '성폭력처벌법 제21조 제4항 제1호',
  },
  {
    label: '살인',
    article: '형법 제250조 제1항',
    penalty: '사형, 무기 또는 5년 이상의 징역',
    max: 'death',
    alwaysExcluded: true,
    exclusionStatute: '형사소송법 제253조의2',
    caution: '사형에 해당하는 살인죄(종범 제외)는 공소시효가 적용되지 않습니다.',
  },
]

// ─────────────────────────────────────────────────────────────
// 기한 계산
// ─────────────────────────────────────────────────────────────

/** 이 계산기가 다루는 절차 */
export type RouteKey =
  | 'appeal' // 항고
  | 'reappealDismissed' // 재항고 — 항고기각 통지 후 30일
  | 'reappealNoAction' // 재항고 (3개월 무처분)
  | 'motionAfterAppealDismissed' // 재정신청 (항고기각 후)
  | 'motionNoAction' // 재정신청 (항고 후 3개월 무처분)
  | 'motionBeforeExpiry' // 재정신청 (공소시효 만료 30일 전 미기소)

export type RouteStatus =
  | 'open' // 지금 신청할 수 있음
  | 'notYet' // 요건이 아직 충족되지 않음
  | 'expired' // 기한이 지남
  | 'done' // 이미 거친 절차
  | 'unavailable' // 지위·죄명 때문에 해당 없음
  | 'notCalculated' // 이 계산기가 계산하지 않음
  | 'needInput' // 계산에 필요한 날짜가 없음

export interface RouteResult {
  key: RouteKey
  label: string
  status: RouteStatus
  /** 제출 마감일 (YYYY-MM-DD) */
  deadline: string | null
  /** 기준일 기준 남은 일수. 당일이면 0, 지났으면 음수 */
  daysLeft: number | null
  /** 요건이 충족되는 날 (notYet 일 때) */
  opensOn: string | null
  statute: string
  note: string
}

/** 신청인 지위 */
export type Standing = '고소인' | '고발인'

export interface DeadlineInput {
  /** 기준일 (오늘) */
  today: string
  /** 범죄행위가 종료한 날 — 제252조 시효 기산점 */
  crimeEndDate?: string
  /** 법정형의 장기. CRIME_PRESETS 에서 고르거나 직접 입력 */
  statutoryMax?: StatutoryMax
  /** 공소시효 만료일을 이미 알고 있으면 직접 지정 (위 두 값보다 우선) */
  expiryOverride?: string
  /** 불기소 처분을 통지받은 날 — 제258조 제1항 */
  dispositionNoticeDate?: string
  /** 항고한 날 */
  appealDate?: string
  /** 항고기각 결정을 통지받은 날 */
  appealDismissedDate?: string
  standing: Standing
  /** 고발인이면서 「형법」 제123조~제126조의 죄인지 — 재정신청 가능 여부가 갈립니다 */
  isAbuseOfAuthorityCrime?: boolean
  /** 선택한 죄명 — 성폭력 특례·시효 배제 판단에 씁니다 */
  preset?: CrimePreset
  /** 성폭력처벌법 제21조 특례 입력 */
  sexCrime?: SexCrimeOptions
}

export interface DeadlineReport {
  /** 공소시효 계산 상세 (특례 반영) */
  limitation: LimitationResult
  /** 공소시효 만료일 */
  expiry: string | null
  /** 만료까지 남은 일수 */
  expiryDaysLeft: number | null
  expired: boolean
  /** 만료 30일 전이 되는 날 — 이 날 이후 항고 없이 재정신청이 열립니다 */
  expiryMinus30: string | null
  /** 재정신청을 할 수 있는 지위인지 */
  canFileMotion: boolean
  routes: RouteResult[]
  warnings: string[]
}

// ─────────────────────────────────────────────────────────────
// 성폭력처벌법 제21조 — 공소시효에 관한 특례
//
// ① 미성년자 피해 → 기산점이 "성년에 달한 날"로 미뤄집니다
// ② DNA 등 과학적 증거 → 기간이 10년 연장됩니다
// ③ 13세 미만·장애인 피해 + 각 호의 죄 → 시효 배제 ("제1항과 제2항에도 불구하고")
// ④ 강간등 살인 등 → 시효 배제
//
// ③④가 ①②를 덮으므로, 배제 판단을 먼저 하고 나머지를 계산합니다.
// ─────────────────────────────────────────────────────────────

/** 민법 제4조 — 사람은 19세로 성년에 이릅니다. */
const AGE_OF_MAJORITY = 19

export interface SexCrimeOptions {
  /** 피해자 생년월일 — 범행 당시 미성년이었는지 판단하고 성년 도달일을 구합니다 */
  victimBirthDate?: string
  /** DNA 등 그 죄를 증명할 수 있는 과학적인 증거가 있는지 */
  scientificEvidence?: boolean
  /** 13세 미만 또는 신체적·정신적 장애가 있는 사람에 대한 범죄인지 */
  under13OrDisabled?: boolean
}

export interface LimitationResult {
  /** 공소시효가 배제되는지 */
  excluded: boolean
  /** 배제 근거 */
  exclusionStatute: string | null
  /** 시효 기산일 (제252조 원칙 또는 성년 도달일) */
  startDate: string | null
  /** 기산일이 성년 도달일로 미뤄졌는지 */
  startMovedToMajority: boolean
  /** 적용된 시효 기간(년) */
  years: number | null
  /** 과학적 증거로 10년이 연장되었는지 */
  extendedByEvidence: boolean
  /** 만료일 */
  expiry: string | null
  /** 적용된 특례 설명 */
  /** 2007-12-21 개정 전 범죄라 종전 규정이 적용되는지 */
  oldLaw: boolean
  notes: string[]
}

/** 성년에 달한 날 = 생년월일 + 19년 */
export function majorityDate(birthDate: string): string {
  return format(addMonths(parseDate(birthDate), AGE_OF_MAJORITY * 12))
}

/**
 * 공소시효를 특례까지 반영해 계산합니다.
 * 만료일을 직접 지정한 경우에는 그 값을 그대로 씁니다.
 */
export function resolveLimitation(input: {
  crimeEndDate?: string
  statutoryMax?: StatutoryMax
  expiryOverride?: string
  preset?: CrimePreset
  sexCrime?: SexCrimeOptions
}): LimitationResult {
  const notes: string[] = []
  const empty: LimitationResult = {
    excluded: false,
    exclusionStatute: null,
    startDate: null,
    startMovedToMajority: false,
    years: null,
    extendedByEvidence: false,
    expiry: null,
    oldLaw: false,
    notes,
  }

  const preset = input.preset

  // 0) 개정 전 범죄 — 종전 시효가 적용되고, 시효 배제 규정도 그때 이미 시효가
  //    지났는지에 따라 달라집니다. 현행 기준으로 날짜를 만들어 내지 않습니다.
  if (
    input.crimeEndDate &&
    !input.expiryOverride &&
    toUTC(parseDate(input.crimeEndDate)) < toUTC(parseDate(LIMITATION_REFORM_DATE))
  ) {
    return { ...empty, oldLaw: true }
  }

  // 1) 배제 판단이 가장 먼저입니다 (③④는 ①②에 우선).
  if (preset?.alwaysExcluded) {
    notes.push('이 죄는 공소시효가 적용되지 않습니다.')
    return { ...empty, excluded: true, exclusionStatute: preset.exclusionStatute ?? null }
  }
  if (preset?.excludedIfUnder13OrDisabled && input.sexCrime?.under13OrDisabled) {
    notes.push('13세 미만 또는 장애가 있는 사람에 대한 범죄로, 공소시효가 적용되지 않습니다.')
    return {
      ...empty,
      excluded: true,
      exclusionStatute: '성폭력처벌법 제21조 제3항',
    }
  }

  if (input.expiryOverride) {
    return { ...empty, expiry: format(parseDate(input.expiryOverride)) }
  }

  const max = input.statutoryMax ?? preset?.max
  if (!input.crimeEndDate || max === undefined) return empty

  // 2) 기산점 — 원칙은 범죄행위 종료일(제252조 제1항)
  let start = parseDate(input.crimeEndDate)
  let startMovedToMajority = false
  const birth = input.sexCrime?.victimBirthDate
  if (preset?.sexCrime && birth) {
    const adult = parseDate(majorityDate(birth))
    // 범행 종료 시점에 아직 성년이 아니었다면 성년 도달일부터 진행합니다.
    if (toUTC(start) < toUTC(adult)) {
      start = adult
      startMovedToMajority = true
      notes.push(`미성년자에 대한 성폭력범죄이므로 성년에 달한 날(${format(adult)})부터 공소시효가 진행합니다.`)
    }
  }

  // 3) 기간 — 과학적 증거가 있으면 10년 연장
  let years = limitationYears(max)
  let extendedByEvidence = false
  if (preset?.sexCrime && input.sexCrime?.scientificEvidence) {
    years += 10
    extendedByEvidence = true
    notes.push('DNA 등 과학적 증거가 있어 공소시효가 10년 연장됩니다.')
  }

  return {
    excluded: false,
    exclusionStatute: null,
    startDate: format(start),
    startMovedToMajority,
    years,
    extendedByEvidence,
    expiry: format(limitationExpiry(start, years)),
    oldLaw: false,
    notes,
  }
}

/** 재정신청 가능 지위 판단 — 제260조 제1항 */
export function canFileMotion(input: Pick<DeadlineInput, 'standing' | 'isAbuseOfAuthorityCrime'>): boolean {
  if (input.standing === '고소인') return true
  return input.isAbuseOfAuthorityCrime === true
}

/** 공소시효 만료일을 구합니다. 지정값이 있으면 그대로 씁니다. */
export function calcExpiry(input: Pick<DeadlineInput, 'crimeEndDate' | 'statutoryMax' | 'expiryOverride'>): string | null {
  if (input.expiryOverride) return format(parseDate(input.expiryOverride))
  if (!input.crimeEndDate || input.statutoryMax === undefined) return null
  const start = parseDate(input.crimeEndDate)
  return format(limitationExpiry(start, limitationYears(input.statutoryMax)))
}

function build(
  key: RouteKey,
  label: string,
  statute: string,
  note: string,
  status: RouteStatus,
  deadline: Ymd | null,
  today: Ymd,
  opensOn: Ymd | null = null,
): RouteResult {
  return {
    key,
    label,
    statute,
    note,
    status,
    deadline: deadline ? format(deadline) : null,
    daysLeft: deadline ? diffDays(today, deadline) : null,
    opensOn: opensOn ? format(opensOn) : null,
  }
}

/**
 * 지금 열려 있는 절차와 각각의 마감일을 한 번에 정리합니다.
 *
 * 기한이 지난 절차도 목록에서 빼지 않고 expired 로 남깁니다.
 * "없다"와 "놓쳤다"는 사용자에게 전혀 다른 정보이기 때문입니다.
 */
export function buildDeadlineReport(input: DeadlineInput): DeadlineReport {
  const today = parseDate(input.today)
  const warnings: string[] = []
  const routes: RouteResult[] = []

  const limitation = resolveLimitation({
    crimeEndDate: input.crimeEndDate,
    statutoryMax: input.statutoryMax,
    expiryOverride: input.expiryOverride,
    preset: input.preset,
    sexCrime: input.sexCrime,
  })
  const expiryStr = limitation.expiry
  const expiry = expiryStr ? parseDate(expiryStr) : null
  const expiryMinus30 = expiry ? addDays(expiry, -30) : null
  const expiryDaysLeft = expiry ? diffDays(today, expiry) : null
  const expired = expiryDaysLeft !== null && expiryDaysLeft < 0

  const motionAllowed = canFileMotion(input)

  // ── 항고 — 공소청법 제57조 제1항 (통지받은 날부터 30일)
  // 항고한 날이 오늘 뒤면 아직 항고하지 않은 것이므로 항고 기한을 그대로 보여 줍니다.
  const appealed = !!input.appealDate && diffDays(today, parseDate(input.appealDate)) <= 0
  if (appealed || input.appealDismissedDate) {
    const due = input.dispositionNoticeDate ? addDaysForPeriod(parseDate(input.dispositionNoticeDate), 30) : null
    const late = due !== null && !!input.appealDate && diffDays(parseDate(input.appealDate), due) < 0
    routes.push(
      build(
        'appeal',
        '항고',
        '공소청법 제57조 제1항',
        (input.appealDismissedDate
          ? '이미 기각 결정을 받았으므로 다음 절차의 기한을 따릅니다.'
          : '항고한 뒤의 절차는 아래에서 기한을 볼 수 있습니다.') +
          (late ? ` 다만 적은 날짜로는 항고 기한(${format(due)})이 지난 뒤에 항고한 것으로 나옵니다. 기한이 지난 항고는 중요한 증거가 새로 발견된 경우 등이 아니면 기각되고(같은 조 제4항·제5항), 아래 절차도 이용하지 못할 수 있습니다.` : ''),
        'done',
        null,
        today,
      ),
    )
  } else if (input.dispositionNoticeDate) {
    const due = addDaysForPeriod(parseDate(input.dispositionNoticeDate), 30)
    routes.push(
      build(
        'appeal',
        '항고',
        '공소청법 제57조 제1항',
        '불기소 처분을 통지받은 날부터 30일 이내에 광역공소청장에게 신청할 수 있습니다.',
        diffDays(today, due) < 0 ? 'expired' : 'open',
        due,
        today,
      ),
    )
  } else {
    routes.push(
      build('appeal', '항고', '공소청법 제57조 제1항', '불기소 처분을 통지받은 날을 입력하면 기한을 계산합니다.', 'needInput', null, today),
    )
  }

  // ── 재항고 — 공소청법 제57조 제3항 제1호 (항고기각 통지받은 날부터 30일)
  if (motionAllowed) {
    routes.push(
      build(
        'reappealDismissed',
        '재항고 (항고기각 후)',
        '공소청법 제57조 제3항',
        '재정신청을 할 수 있는 사람은 재항고를 할 수 없습니다. 재정신청 쪽에서 기한을 볼 수 있습니다.',
        'unavailable',
        null,
        today,
      ),
    )
  } else if (input.appealDismissedDate) {
    const due = addDaysForPeriod(parseDate(input.appealDismissedDate), 30)
    routes.push(
      build(
        'reappealDismissed',
        '재항고 (항고기각 후)',
        '공소청법 제57조 제3항 제1호',
        '항고기각 결정을 통지받은 날부터 30일 이내에 광역공소청을 거쳐 검찰총장에게 재항고할 수 있습니다.',
        diffDays(today, due) < 0 ? 'expired' : 'open',
        due,
        today,
      ),
    )
  } else {
    routes.push(
      build('reappealDismissed', '재항고 (항고기각 후)', '공소청법 제57조 제3항 제1호', '항고기각 결정을 통지받은 날을 입력하면 기한을 계산합니다.', 'needInput', null, today),
    )
  }

  // ── 재항고 — 공소청법 제57조 제3항 제2호 (항고 후 3개월 무처분 → 그 날부터 30일)
  //    재정신청을 할 수 있는 사람은 재항고를 할 수 없습니다(같은 항 괄호).
  if (motionAllowed) {
    routes.push(
      build(
        'reappealNoAction',
        '재항고 (3개월 무처분)',
        '공소청법 제57조 제3항',
        '재정신청을 할 수 있는 사람은 재항고를 할 수 없습니다. 재정신청 쪽에서 기한을 볼 수 있습니다.',
        'unavailable',
        null,
        today,
      ),
    )
  } else if (input.appealDismissedDate) {
    // 기각 결정이 나왔으면 "처분 없이" 라는 요건이 깨집니다. 3개월이 지난 뒤에
    // 기각됐더라도 기각 통지부터 세는 쪽이 더 늦게 끝나므로 잃는 기간이 없습니다.
    routes.push(
      build(
        'reappealNoAction',
        '재항고 (3개월 무처분)',
        '공소청법 제57조 제3항 제2호',
        '이미 항고기각 결정을 받았으므로 ‘재항고 (항고기각 후)’의 기한을 따릅니다.',
        'unavailable',
        null,
        today,
      ),
    )
  } else if (input.appealDate) {
    const opens = addMonths(parseDate(input.appealDate), 3)
    const due = addDaysForPeriod(opens, 30)
    routes.push(
      build(
        'reappealNoAction',
        '재항고 (3개월 무처분)',
        '공소청법 제57조 제3항 제2호',
        '항고한 날부터 처분 없이 3개월이 지나면, 그 날부터 30일 이내에 검찰총장에게 재항고할 수 있습니다.',
        diffDays(today, opens) > 0 ? 'notYet' : diffDays(today, due) < 0 ? 'expired' : 'open',
        due,
        today,
        opens,
      ),
    )
  } else {
    routes.push(
      build('reappealNoAction', '재항고 (3개월 무처분)', '공소청법 제57조 제3항 제2호', '항고한 날을 입력하면 기한을 계산합니다.', 'needInput', null, today),
    )
  }

  // ── 재정신청 (항고기각 후) — 제260조 제3항 (통지받은 날부터 10일)
  if (!motionAllowed) {
    routes.push(
      build(
        'motionAfterAppealDismissed',
        '재정신청 (항고기각 후)',
        '형사소송법 제260조 제1항',
        '고발인은 「형법」 제123조부터 제126조까지의 죄에 한정해 재정신청을 할 수 있습니다.',
        'unavailable',
        null,
        today,
      ),
    )
  } else if (input.appealDismissedDate) {
    const due = addDaysForPeriod(parseDate(input.appealDismissedDate), 10)
    routes.push(
      build(
        'motionAfterAppealDismissed',
        '재정신청 (항고기각 후)',
        '형사소송법 제260조 제3항',
        '항고기각 결정을 통지받은 날부터 10일 이내에 지방공소청장 또는 지청장에게 제출합니다.',
        diffDays(today, due) < 0 ? 'expired' : 'open',
        due,
        today,
      ),
    )
  } else {
    routes.push(
      build('motionAfterAppealDismissed', '재정신청 (항고기각 후)', '형사소송법 제260조 제3항', '항고기각 결정을 통지받은 날을 입력하면 기한을 계산합니다.', 'needInput', null, today),
    )
  }

  // ── 재정신청 (항고 후 3개월 무처분) — 제260조 제2항 제2호 + 제3항 (사유 발생일부터 10일)
  if (!motionAllowed) {
    routes.push(
      build('motionNoAction', '재정신청 (3개월 무처분)', '형사소송법 제260조 제2항 제2호', '재정신청을 할 수 있는 지위가 아닙니다.', 'unavailable', null, today),
    )
  } else if (input.appealDismissedDate) {
    routes.push(
      build(
        'motionNoAction',
        '재정신청 (3개월 무처분)',
        '형사소송법 제260조 제2항 제2호',
        '이미 항고기각 결정을 받았으므로 ‘재정신청 (항고기각 후)’의 기한을 따릅니다.',
        'unavailable',
        null,
        today,
      ),
    )
  } else if (input.appealDate) {
    const opens = addMonths(parseDate(input.appealDate), 3)
    const due = addDaysForPeriod(opens, 10)
    routes.push(
      build(
        'motionNoAction',
        '재정신청 (3개월 무처분)',
        '형사소송법 제260조 제2항 제2호',
        '항고 후 처분 없이 3개월이 지나면 항고를 거치지 않은 것으로 보아, 그 날부터 10일 이내에 재정신청을 할 수 있습니다.',
        diffDays(today, opens) > 0 ? 'notYet' : diffDays(today, due) < 0 ? 'expired' : 'open',
        due,
        today,
        opens,
      ),
    )
  } else {
    routes.push(
      build('motionNoAction', '재정신청 (3개월 무처분)', '형사소송법 제260조 제2항 제2호', '항고한 날을 입력하면 기한을 계산합니다.', 'needInput', null, today),
    )
  }

  // ── 재정신청 (공소시효 만료 30일 전 미기소) — 제260조 제2항 제3호 + 제3항 단서
  //    이 경로만 마감이 "만료일 전날"입니다. 다른 경로와 달리 10일이 아닙니다.
  if (!motionAllowed) {
    routes.push(
      build('motionBeforeExpiry', '재정신청 (공소시효 임박)', '형사소송법 제260조 제2항 제3호', '재정신청을 할 수 있는 지위가 아닙니다.', 'unavailable', null, today),
    )
  } else if (limitation.excluded) {
    // 시효가 배제되는 죄는 "만료 30일 전" 이라는 시점 자체가 생기지 않습니다.
    routes.push(
      build(
        'motionBeforeExpiry',
        '재정신청 (공소시효 임박)',
        '형사소송법 제260조 제2항 제3호',
        '이 죄는 공소시효가 적용되지 않으므로, 시효 임박을 이유로 한 재정신청은 해당하지 않습니다.',
        'unavailable',
        null,
        today,
      ),
    )
  } else if (limitation.oldLaw) {
    routes.push(
      build(
        'motionBeforeExpiry',
        '재정신청 (공소시효 임박)',
        '형사소송법 제260조 제2항 제3호',
        '공소시효 만료일을 계산하지 않았으므로 이 기한도 계산하지 않습니다.',
        'notCalculated',
        null,
        today,
      ),
    )
  } else if (expiry && expiryMinus30) {
    const due = addDays(expiry, -1) // 만료일 전날까지
    routes.push(
      build(
        'motionBeforeExpiry',
        '재정신청 (공소시효 임박)',
        '형사소송법 제260조 제2항 제3호',
        '공소시효 만료일 30일 전까지 공소가 제기되지 않으면, 항고를 거치지 않고 만료일 전날까지 재정신청을 할 수 있습니다.',
        diffDays(today, expiryMinus30) > 0 ? 'notYet' : diffDays(today, due) < 0 ? 'expired' : 'open',
        due,
        today,
        expiryMinus30,
      ),
    )
  } else {
    routes.push(
      build('motionBeforeExpiry', '재정신청 (공소시효 임박)', '형사소송법 제260조 제2항 제3호', '범죄 종료일과 죄명(또는 공소시효 만료일)을 입력하면 계산합니다.', 'needInput', null, today),
    )
  }

  const entered = [input.crimeEndDate, input.dispositionNoticeDate, input.appealDate, input.appealDismissedDate]
  if (entered.some(d => d && diffDays(today, parseDate(d)) > 0)) {
    warnings.push('입력한 날짜 가운데 오늘 이후인 날이 있습니다. 날짜를 잘못 적었는지 확인할 수 있습니다.')
  }

  if (limitation.oldLaw) {
    warnings.push(
      '2007년 12월 21일 전에 저지른 죄에는 지금보다 짧은 옛 공소시효가 적용됩니다(법률 제8730호 부칙 제3조). 그 뒤 생긴 시효 폐지·연장 규정이 적용되는지도 사건마다 달라 자동으로 계산하지 않았습니다. 무료 상담 창구에서 확인할 수 있습니다.',
    )
  }

  if (limitation.excluded) {
    warnings.push(
      `이 죄는 공소시효가 적용되지 않습니다${limitation.exclusionStatute ? ` (${limitation.exclusionStatute})` : ''}. 시간이 얼마나 지났는지와 무관하게 수사·기소가 가능합니다.`,
    )
  } else if (expired) {
    warnings.push('계산상 공소시효가 이미 지난 것으로 보입니다. 시효가 지나면 어떤 절차로도 처벌을 구할 수 없습니다.')
  } else if (expiryDaysLeft !== null && expiryDaysLeft <= 90) {
    warnings.push('공소시효 만료가 90일 이내로 임박했습니다.')
  }

  for (const note of limitation.notes) warnings.push(note)

  if (input.preset?.sexCrime && !limitation.excluded) {
    warnings.push(
      '성폭력범죄는 피해자가 미성년자였는지, 과학적 증거가 있는지, 13세 미만·장애인 피해인지에 따라 계산이 크게 달라집니다(성폭력처벌법 제21조). 해당 사항을 빠짐없이 입력했는지 다시 확인할 수 있습니다.',
    )
  }

  if (!limitation.excluded && input.crimeEndDate) {
    warnings.push(
      '공소시효는 "범죄행위가 종료한 때"부터 진행합니다(제252조). 감금처럼 위법 상태가 이어지는 죄는 그 상태가 풀린 날이, 같은 피해자를 상대로 반복된 행위는 마지막 행위가 끝난 날이 기산일이 될 수 있습니다. 어느 날짜가 기산일인지는 판례로 판단되는 영역이므로, 입력한 날짜가 맞는지 확인이 필요합니다.',
    )
  }

  warnings.push('항고·재항고와 재정신청(공소시효 임박 제외)의 마지막 날이 토요일·일요일이면 다음 월요일로 계산했습니다. 공소시효는 주말이어도 늘어나지 않습니다. 공휴일은 반영하지 않았습니다. 계산된 날짜보다 여유 있게 제출하는 편이 안전합니다.')
  warnings.push(
    '범인이 형사처분을 면할 목적으로 국외에 있었던 기간은 공소시효가 정지되므로(제253조 제3항), 실제 만료일이 더 늦을 수 있습니다.',
  )
  warnings.push('재정신청을 하면 재정결정이 확정될 때까지 공소시효의 진행이 정지됩니다(제262조의4 제1항).')

  return {
    limitation,
    expiry: expiryStr,
    expiryDaysLeft,
    expired,
    expiryMinus30: expiryMinus30 ? format(expiryMinus30) : null,
    canFileMotion: motionAllowed,
    routes,
    warnings,
  }
}
