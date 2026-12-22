/**
 * 민사 기한 계산 — 답변서 · 이의신청 · 항소 · 상고 · 즉시항고
 *
 * 나홀로소송에서 사건이 무너지는 지점은 소장이 아니라 그 뒤입니다.
 * 항소 2주, 지급명령 이의 2주, 이행권고결정 이의 2주 — 모두 불변기간이라
 * 하루만 넘겨도 되돌릴 수 없습니다. 이길 사건을 기한으로 지는 일을 막는 것이
 * 이 모듈의 목적입니다.
 *
 * 근거 조문 (국가법령정보 API 원문 대조 완료):
 *   민사소송법 제170조   기간의 계산은 민법에 따른다
 *   민사소송법 제172조   불변기간은 늘이거나 줄일 수 없다 (부가기간은 가능)
 *   민사소송법 제173조   소송행위의 추후보완 — 사유 소멸일부터 2주(외국 30일)
 *   민사소송법 제256조   답변서 제출 — 소장 부본 송달일부터 30일
 *   민사소송법 제396조   항소 — 판결서 송달일부터 2주 (불변기간)
 *   민사소송법 제425조   상고심에 항소심 절차 준용 → 상고기간도 2주
 *   민사소송법 제427조   상고이유서 — 소송기록접수통지일부터 20일
 *   민사소송법 제429조   상고이유서 미제출 시 상고기각
 *   민사소송법 제444조   즉시항고 — 재판 고지일부터 1주 (불변기간)
 *   민사소송법 제470조   지급명령 이의 — 송달일부터 2주 (불변기간)
 *   소액사건심판법 제5조의4  이행권고결정 이의 — 등본 송달일부터 2주 (불변기간)
 *
 * prosecution-deadline.ts 와 마찬가지로 objection-rules.ts 의 날짜 유틸을
 * 공유하지 않습니다. 그 파일은 "외부 의존이 없는 순수 함수로 유지한다"고
 * 못박아 둔 안전 임계 모듈입니다.
 */

// ─────────────────────────────────────────────────────────────
// 날짜 유틸 — 타임존 영향을 받지 않도록 UTC 기준으로만 계산합니다.
// ─────────────────────────────────────────────────────────────

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/

interface Ymd {
  y: number
  m: number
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

/** 요일 (0=일, 6=토) */
function weekday(ymd: Ymd): number {
  return new Date(toUTC(ymd)).getUTCDay()
}

// ─────────────────────────────────────────────────────────────
// 절차 정의
// ─────────────────────────────────────────────────────────────

export type ProcedureKey =
  | 'answer' // 답변서
  | 'paymentOrderObjection' // 지급명령 이의신청
  | 'performanceOrderObjection' // 이행권고결정 이의신청
  | 'appeal' // 항소
  | 'finalAppeal' // 상고
  | 'finalAppealBrief' // 상고이유서
  | 'immediateAppeal' // 즉시항고
  | 'supplement' // 소송행위의 추후보완 (제173조)

/** 기간의 단위 */
type Unit = 'day' | 'week'

/**
 * 절차의 계산 규칙만 담습니다.
 *
 * 화면 문구(절차 이름·기산 서류명·설명·기한 도과 시 결과)는 여기 두지
 * 않습니다. 18개 언어를 지원하는 화면이라 이 모듈이 한국어 문구를 소유하면
 * 번역이 불가능해집니다. 문구는 사전(src/i18n)에 있고, 화면이 key 로 찾습니다.
 */
export interface Procedure {
  key: ProcedureKey
  amount: number
  unit: Unit
  /**
   * 불변기간인지.
   * 불변기간은 법원도 늘이거나 줄일 수 없습니다(제172조 제1항 단서).
   * 놓치면 되돌릴 방법이 추후보완(제173조)뿐이라 경고 수준을 달리합니다.
   */
  strict: boolean
  /** 근거 조문 — 출처를 식별하는 인용이므로 번역하지 않습니다 */
  statute: string
}

export const PROCEDURES: Procedure[] = [
  { key: 'answer', amount: 30, unit: 'day', strict: false, statute: '민사소송법 제256조 제1항' },
  { key: 'paymentOrderObjection', amount: 2, unit: 'week', strict: true, statute: '민사소송법 제470조' },
  { key: 'performanceOrderObjection', amount: 2, unit: 'week', strict: true, statute: '소액사건심판법 제5조의4' },
  { key: 'appeal', amount: 2, unit: 'week', strict: true, statute: '민사소송법 제396조' },
  { key: 'finalAppeal', amount: 2, unit: 'week', strict: true, statute: '민사소송법 제425조, 제396조' },
  { key: 'finalAppealBrief', amount: 20, unit: 'day', strict: false, statute: '민사소송법 제427조' },
  { key: 'immediateAppeal', amount: 1, unit: 'week', strict: true, statute: '민사소송법 제444조' },
]

export function findProcedure(key: ProcedureKey): Procedure {
  const found = PROCEDURES.find(p => p.key === key)
  if (!found) throw new Error(`알 수 없는 절차입니다: ${key}`)
  return found
}

// ─────────────────────────────────────────────────────────────
// 계산
// ─────────────────────────────────────────────────────────────

export interface DeadlineResult {
  procedure: Procedure
  /** 기산일 (서류를 받은 날) */
  triggerDate: string
  /** 주말 보정 전 만료일 */
  rawDeadline: string
  /** 최종 만료일 (토·일요일이면 다음 월요일) */
  deadline: string
  /** 말일이 주말이라 이동했는지 */
  movedForWeekend: boolean
  /** 기준일로부터 남은 일수. 당일이면 0, 지났으면 음수 */
  daysLeft: number
  expired: boolean
  /** 남은 기간이 절반 이하로 줄었는지 */
  urgent: boolean
}

/**
 * 민법 제157조(초일불산입)에 따라 서류를 받은 날의 다음 날부터 기산합니다.
 * 결과적으로 "받은 날 + 기간"이 만료일이 됩니다.
 *
 * 민법 제161조는 기간의 말일이 토요일 또는 공휴일이면 그 다음 날 만료한다고
 * 정합니다. 토·일요일만 반영하고 공휴일은 반영하지 않습니다.
 * 따라서 실제 만료일이 계산 결과보다 늦어질 수는 있어도 빨라지지는 않습니다.
 * 안전한 방향의 오차입니다.
 */
export function calcDeadline(key: ProcedureKey, triggerDate: string, today: string): DeadlineResult {
  const procedure = findProcedure(key)
  const trigger = parseDate(triggerDate)
  const base = parseDate(today)

  const days = procedure.unit === 'week' ? procedure.amount * 7 : procedure.amount
  const raw = addDays(trigger, days)

  let final = raw
  let movedForWeekend = false
  const day = weekday(raw)
  if (day === 6) {
    final = addDays(raw, 2) // 토요일 → 월요일
    movedForWeekend = true
  } else if (day === 0) {
    final = addDays(raw, 1) // 일요일 → 월요일
    movedForWeekend = true
  }

  const daysLeft = diffDays(base, final)

  return {
    procedure,
    triggerDate: format(trigger),
    rawDeadline: format(raw),
    deadline: format(final),
    movedForWeekend,
    daysLeft,
    expired: daysLeft < 0,
    urgent: daysLeft >= 0 && daysLeft * 2 <= days,
  }
}

/**
 * 추후보완 기한 — 민사소송법 제173조.
 * 당사자가 책임질 수 없는 사유로 불변기간을 지키지 못한 경우,
 * 그 사유가 없어진 날부터 2주(사유가 없어질 당시 외국에 있었다면 30일) 이내에
 * 게을리 한 소송행위를 보완할 수 있습니다.
 */
export function calcSupplementDeadline(
  reasonEndDate: string,
  today: string,
  abroad = false,
): DeadlineResult {
  const procedure: Procedure = {
    key: 'supplement',
    amount: abroad ? 30 : 2,
    unit: abroad ? 'day' : 'week',
    strict: false,
    statute: '민사소송법 제173조',
  }

  const trigger = parseDate(reasonEndDate)
  const base = parseDate(today)
  const days = abroad ? 30 : 14
  const raw = addDays(trigger, days)

  let final = raw
  let movedForWeekend = false
  const day = weekday(raw)
  if (day === 6) {
    final = addDays(raw, 2)
    movedForWeekend = true
  } else if (day === 0) {
    final = addDays(raw, 1)
    movedForWeekend = true
  }

  const daysLeft = diffDays(base, final)

  return {
    procedure,
    triggerDate: format(trigger),
    rawDeadline: format(raw),
    deadline: format(final),
    movedForWeekend,
    daysLeft,
    expired: daysLeft < 0,
    urgent: daysLeft >= 0 && daysLeft * 2 <= days,
  }
}

