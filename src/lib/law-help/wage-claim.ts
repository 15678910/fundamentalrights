/**
 * 임금체불 대응 — 소멸시효 · 금품청산 · 3배 손해배상 요건
 *
 * 왜 이 화면이 필요한가:
 *   이주노동자에게 가장 흔한 법률 문제가 임금체불입니다. 그런데 임금채권의
 *   소멸시효는 사건 전체에 하나로 걸리지 않고 **매월 임금마다 따로** 진행합니다
 *   (근로기준법 제49조). 3년치가 밀렸다면 오래된 달치는 이미 시효가 지났고
 *   최근 달치는 살아 있는 상태가 됩니다.
 *
 *   "언제까지 청구할 수 있나요"에 하나의 날짜로 답하면 틀립니다.
 *   이 모듈은 월별로 나누어 계산합니다.
 *
 * 근거 조문 (국가법령정보 API 원문 대조 완료):
 *   근로기준법 제36조     퇴직·사망 시 14일 이내 금품 청산 (합의로 연장 가능)
 *   근로기준법 제37조     미지급 임금 지연이자 — 연 40% 이내에서 대통령령
 *   근로기준법 제43조     임금은 통화로 직접 전액을, 매월 1회 이상 정기일에
 *   근로기준법 제43조의8  체불액의 3배 이내 손해배상 청구
 *   근로기준법 제49조     임금채권은 3년간 행사하지 아니하면 시효로 소멸
 *   근로기준법 제104조    노동감독관에게 통보(진정) 가능 / 통보를 이유로 불리한 처우 금지
 *   근로기준법 제107조    제1항 — 제36조·제43조 위반 5년 이하 징역 또는 5천만원 이하 벌금
 *                         제2항 — 피해자의 명시적 의사에 반해 공소를 제기할 수 없음
 *                         (명단 공개 기간 중 다시 체불한 사업주는 예외)
 *   민법 제174조          최고는 6개월 내 재판상 청구 등이 없으면 시효중단 효력 없음
 *
 * 자동화하지 않은 것:
 *   제43조의8 제1항 제1호의 "명백한 고의"는 판단 영역이라 판정하지 않습니다.
 *   객관적으로 셀 수 있는 제2호·제3호만 계산합니다.
 *
 * 이 파일은 표시 문구를 갖지 않습니다. 조문 인용만 예외입니다
 * (admin-deadline.ts · civil-deadline.ts 와 같은 규칙).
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
 * 최종월에 해당일이 없으면 그 달의 말일로 만료합니다.
 */
function addMonths(start: Ymd, months: number): Ymd {
  const total = start.m - 1 + months
  const yearShift = Math.floor(total / 12)
  const y = start.y + yearShift
  // JS 의 % 는 음수에서 음수를 돌려줍니다. 시효 경계일은 3년 "전" 을 구하므로
  // months 가 음수로 들어오고, 그대로 쓰면 월이 -4 같은 값이 됩니다.
  const m = total - yearShift * 12 + 1
  return { y, m, d: Math.min(start.d, daysInMonth(y, m)) }
}

// ─────────────────────────────────────────────────────────────
// 모델
// ─────────────────────────────────────────────────────────────

/** 임금채권 소멸시효 — 근로기준법 제49조 */
export const PRESCRIPTION_YEARS = 3

/** 퇴직·사망 시 금품 청산 기한 — 근로기준법 제36조 */
export const SETTLEMENT_DAYS = 14

/** 최고의 시효중단 효력 유지 기간 — 민법 제174조 */
export const DEMAND_FOLLOWUP_MONTHS = 6

export type EmploymentStatus = 'current' | 'resigned'

/** 체불된 임금 한 건 — 지급일이 각각 따로 시효를 시작합니다 */
export interface UnpaidItem {
  /** 원래 지급받았어야 할 날 (YYYY-MM-DD) */
  dueDate: string
  /** 금액 (원). 3배 배상 요건 계산에만 씁니다 */
  amount?: number
}

export type ItemStatus =
  | 'notDue' // 받기로 한 날이 아직 오지 않음
  | 'alive' // 아직 청구할 수 있음
  | 'urgent' // 시효 만료가 90일 이내
  | 'expired' // 시효가 지난 것으로 보임

export interface ItemResult {
  dueDate: string
  amount?: number
  /** 시효 만료일 = 지급일 + 3년 */
  expiry: string
  daysLeft: number
  status: ItemStatus
}

export interface WageClaimInput {
  /** 기준일 (오늘) */
  today: string
  status: EmploymentStatus
  /** 퇴직한 날 — 제36조의 14일은 여기서 시작합니다 */
  resignDate?: string
  /** 체불된 임금 목록 */
  items?: UnpaidItem[]
  /** 최근 1년간 임금을 주지 않은 개월 수 — 제43조의8 제1항 제2호 */
  unpaidMonthsInYear?: number
  /** 3개월분 통상임금 (원) — 제43조의8 제1항 제3호 비교 기준 */
  threeMonthsOrdinaryWage?: number
}

/** 제43조의8 제1항 각 호의 충족 여부 */
export interface TripleDamageCheck {
  /** 제2호 — 1년 동안 미지급 개월 수가 3개월 이상 */
  monthsRuleMet: boolean
  /** 제3호 — 미지급 총액이 3개월분 통상임금 이상 */
  amountRuleMet: boolean
  /** 둘 중 하나라도 충족 (제1호 "명백한 고의"는 판단하지 않습니다) */
  anyObjectiveRuleMet: boolean
  /** 계산에 쓰인 미지급 총액 — 시효가 지난 임금과 아직 받을 날이 오지 않은 임금은 뺍니다 */
  totalUnpaid: number | null
  /** 금액을 적었지만 위 총액에서 뺀 임금이 있는지 */
  someAmountsLeftOut: boolean
  /** 총액에 제43조의8 시행(2025-10-23) 전 임금이 들어 있는지 */
  mayPredateEffective: boolean
}

/** 근로기준법 제43조의8 시행일 — 법률 제20520호 부칙 제1조(공포 후 1년) */
export const TRIPLE_DAMAGE_EFFECTIVE = '2025-10-23'

export type WarningKey =
  | 'futureDate' // 오늘 이후 날짜가 입력됐습니다
  | 'tripleDamageEffective' // 시행 전 체불에는 3배 배상이 적용되지 않을 수 있습니다
  | 'prescriptionPerItem' // 시효는 임금별로 따로 진행합니다
  | 'someExpired' // 이미 시효가 지난 것으로 보이는 임금이 있습니다
  | 'urgentItems' // 90일 이내에 시효가 만료되는 임금이 있습니다
  | 'settlementDue' // 퇴직 후 14일이 지났습니다
  | 'settlementExtendable' // 합의로 연장할 수 있습니다
  | 'consentToPunish' // 반의사불벌 — 합의 시 처벌을 구할 수 없게 됩니다
  | 'demandNeedsSuit' // 내용증명만으로는 시효가 중단되지 않습니다
  | 'retaliationBanned' // 진정을 이유로 불이익을 주지 못합니다
  | 'tripleDamage' // 3배 손해배상 청구를 검토할 수 있습니다
  | 'tripleDamageIntent' // "명백한 고의"는 이 계산기가 판단하지 않습니다
  | 'delayInterest' // 지연이자를 함께 청구할 수 있습니다
  | 'guaranteeFund' // 대지급금 제도를 확인해 보세요
  | 'holidays' // 공휴일 미반영

export interface WageClaimReport {
  /** 오늘 기준으로 이 날 이전에 지급일이 도래한 임금은 시효가 지났을 수 있습니다 */
  prescriptionCutoff: string
  items: ItemResult[]
  /** 퇴직자의 금품 청산 기한 (퇴직일 + 14일) */
  settlementDue: string | null
  settlementDaysLeft: number | null
  settlementOverdue: boolean
  triple: TripleDamageCheck
  warnings: WarningKey[]
}

// ─────────────────────────────────────────────────────────────
// 계산
// ─────────────────────────────────────────────────────────────

/**
 * 기간의 말일이 토요일·일요일이면 다음 월요일에 만료합니다(민법 제161조).
 * 공휴일은 해마다 달라 반영하지 않고 화면에서 따로 알립니다.
 */
function shiftWeekend(ymd: Ymd): Ymd {
  const day = new Date(toUTC(ymd)).getUTCDay()
  if (day === 6) return addDays(ymd, 2)
  if (day === 0) return addDays(ymd, 1)
  return ymd
}

/**
 * 오늘 기준 시효 경계일.
 *
 * 이 날짜보다 앞서 지급일이 도래한 임금은 3년이 지나 소멸했을 수 있습니다.
 * 사건 전체에 하나의 만료일이 있는 것이 아니라는 점을 화면에서 보여 주기
 * 위해 따로 내보냅니다. 말일이 주말이면 월요일까지 청구할 수 있으므로,
 * 월요일에는 경계일이 그만큼 앞당겨집니다.
 */
export function prescriptionCutoff(today: string): string {
  let cutoff = addMonths(parseDate(today), -PRESCRIPTION_YEARS * 12)
  // 오늘이 2월 29일이면 3년 전 2월 28일의 만료일은 어제입니다.
  if (itemExpiry(format(cutoff)) < today) cutoff = addDays(cutoff, 1)
  for (;;) {
    const before = addDays(cutoff, -1)
    if (itemExpiry(format(before)) < today) return format(cutoff)
    cutoff = before
  }
}

/** 임금 한 건의 시효 만료일 — 지급일 + 3년 (말일이 주말이면 월요일) */
export function itemExpiry(dueDate: string): string {
  return format(shiftWeekend(addMonths(parseDate(dueDate), PRESCRIPTION_YEARS * 12)))
}

function evaluateItem(item: UnpaidItem, today: Ymd): ItemResult {
  const expiry = parseDate(itemExpiry(item.dueDate))
  const daysLeft = diffDays(today, expiry)
  const status: ItemStatus =
    diffDays(today, parseDate(item.dueDate)) > 0 ? 'notDue' : daysLeft < 0 ? 'expired' : daysLeft <= 90 ? 'urgent' : 'alive'
  return { dueDate: item.dueDate, amount: item.amount, expiry: format(expiry), daysLeft, status }
}

/**
 * 제43조의8 제1항의 객관적 요건만 판정합니다.
 *
 * 제1호("명백한 고의")는 사용자의 내심을 다투는 문제라 자동화하지 않습니다.
 * 잘못 "요건을 갖췄다"고 안내하면 이용자가 3배를 기대하고 소송을 냅니다.
 */
export function checkTripleDamage(input: WageClaimInput): TripleDamageCheck {
  const today = parseDate(input.today)
  // 시효가 남았고 받기로 한 날이 지난 임금만 셉니다.
  const live = (input.items ?? []).filter(i => {
    const { status } = evaluateItem(i, today)
    return status === 'alive' || status === 'urgent'
  })
  const priced = (input.items ?? []).filter(i => typeof i.amount === 'number')
  const counted = live.filter(i => typeof i.amount === 'number')
  const amounts = counted.map(i => i.amount as number)
  const totalUnpaid = amounts.length > 0 ? amounts.reduce((sum, a) => sum + a, 0) : null

  const monthsRuleMet = (input.unpaidMonthsInYear ?? 0) >= 3
  const amountRuleMet =
    totalUnpaid !== null &&
    typeof input.threeMonthsOrdinaryWage === 'number' &&
    input.threeMonthsOrdinaryWage > 0 &&
    totalUnpaid >= input.threeMonthsOrdinaryWage

  return {
    monthsRuleMet,
    amountRuleMet,
    anyObjectiveRuleMet: monthsRuleMet || amountRuleMet,
    totalUnpaid,
    someAmountsLeftOut: counted.length < priced.length,
    mayPredateEffective: live.length === 0 || live.some(i => i.dueDate < TRIPLE_DAMAGE_EFFECTIVE),
  }
}

/**
 * 체불 임금의 청구 가능 여부와 기한을 정리합니다.
 *
 * 시효가 지난 임금도 목록에서 빼지 않고 expired 로 남깁니다.
 * "없다"와 "놓쳤다"는 이용자에게 전혀 다른 정보이기 때문입니다.
 */
export function buildWageClaimReport(input: WageClaimInput): WageClaimReport {
  const today = parseDate(input.today)
  const warnings: WarningKey[] = []

  const items = (input.items ?? []).map(item => evaluateItem(item, today))
  // 오래된 것부터 보여 줍니다. 시효가 급한 순서이기 때문입니다.
  items.sort((a, b) => (a.dueDate < b.dueDate ? -1 : a.dueDate > b.dueDate ? 1 : 0))

  let settlementDue: string | null = null
  let settlementDaysLeft: number | null = null
  let settlementOverdue = false
  if (input.status === 'resigned' && input.resignDate) {
    const due = shiftWeekend(addDays(parseDate(input.resignDate), SETTLEMENT_DAYS))
    settlementDue = format(due)
    settlementDaysLeft = diffDays(today, due)
    settlementOverdue = settlementDaysLeft < 0
  }

  const triple = checkTripleDamage(input)

  // ── 경고 구성
  const futureResign = input.status === 'resigned' && !!input.resignDate && diffDays(today, parseDate(input.resignDate)) > 0
  if (futureResign || items.some(i => i.status === 'notDue')) warnings.push('futureDate')
  warnings.push('prescriptionPerItem')

  if (items.some(i => i.status === 'expired')) warnings.push('someExpired')
  if (items.some(i => i.status === 'urgent')) warnings.push('urgentItems')

  if (settlementOverdue) warnings.push('settlementDue')
  if (input.status === 'resigned' && input.resignDate) warnings.push('settlementExtendable')

  if (triple.anyObjectiveRuleMet) {
    warnings.push('tripleDamage')
    warnings.push('tripleDamageIntent')
    if (triple.mayPredateEffective) warnings.push('tripleDamageEffective')
  }

  warnings.push('delayInterest')
  warnings.push('consentToPunish')
  warnings.push('retaliationBanned')
  warnings.push('demandNeedsSuit')
  warnings.push('guaranteeFund')
  warnings.push('holidays')

  return {
    prescriptionCutoff: prescriptionCutoff(input.today),
    items,
    settlementDue,
    settlementDaysLeft,
    settlementOverdue,
    triple,
    warnings,
  }
}
