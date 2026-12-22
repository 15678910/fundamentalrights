/**
 * 행정심판 · 행정소송 기한 계산
 *
 * 왜 계산기가 필요한가:
 *   행정 처분에 불복하는 기한은 "둘 중 먼저 오는 날"입니다. 행정심판은
 *   안 날부터 90일과 있은 날부터 180일이 동시에 돌아가고, 행정소송은
 *   90일과 1년이 동시에 돌아갑니다. 하나만 보면 이미 지난 기한을
 *   남았다고 착각하게 됩니다.
 *
 *   여기에 처분 종류에 따라 (1) 행정심판을 반드시 거쳐야 하는 경우와
 *   (2) 행정심판법이 아예 적용되지 않는 경우가 섞여 있습니다. 이를
 *   모르고 바로 소송을 내면 각하되고, 그 사이 90일이 지나갑니다.
 *
 * 근거 조문 (국가법령정보 API 원문 대조 완료):
 *   행정심판법   제27조     심판청구의 기간
 *                  ①  안 날부터 90일 (불변기간 — ④)
 *                  ②  불가항력 — 사유 소멸일부터 14일 (국외 30일)
 *                  ③  있었던 날부터 180일 (정당한 사유 예외)
 *                  ⑤  더 긴 기간으로 잘못 알린 경우 그 기간 내 청구도 유효
 *                  ⑥  기간을 알리지 않은 경우 ③의 기간 적용
 *                  ⑦  무효등확인심판·부작위 의무이행심판에는 적용하지 않음
 *   행정소송법   제18조 ①  임의적 전치가 원칙 (개별법에 예외)
 *   행정소송법   제20조     제소기간
 *                  ①  안 날부터 90일. 심판을 거쳤으면 재결서 정본 송달일부터
 *                  ②  있은 날부터 1년 (재결을 거쳤으면 재결이 있은 날부터 1년)
 *                  ③  불변기간
 *   행정소송법   제38조 ①  무효등확인소송 — 준용 목록에 제20조가 없음 → 제소기간 없음
 *   행정소송법   제38조 ②  부작위위법확인소송 — 제20조를 준용 → 제소기간 있음
 *   도로교통법   제142조    운전면허 등 — 재결을 거치지 않으면 소송 불가
 *   국가공무원법 제16조 ①  징계 등 — 소청심사를 거치지 않으면 소송 불가
 *   국가공무원법 제76조 ①  소청심사 — 처분사유 설명서를 받은 날부터 30일
 *   국세기본법   제56조 ①  「행정심판법」을 적용하지 아니한다
 *   국세기본법   제56조 ②  심사청구·심판청구를 거치지 않으면 소송 불가
 *   국세기본법   제56조 ③  소송 — 결정 통지를 받은 날부터 90일 (1년 한도 없음)
 *   국세기본법   제61조 ①  심사청구 — 안 날부터 90일
 *   국세기본법   제68조 ①  심판청구 — 안 날부터 90일
 *   관세법       제120조    국세와 같은 구조
 *
 * 이 파일은 표시 문구를 갖지 않습니다. 데이터 모듈이 한국어를 소유하면
 * 18개 언어 지원이 불가능해집니다 (civil-deadline.ts 와 같은 규칙).
 * 조문 인용은 예외입니다 — 번역하면 대조가 불가능해지기 때문입니다.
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
 * 기산일에 그대로 개월/년을 더한 날짜가 만료일이 되고,
 * 최종월에 해당일이 없으면 그 달의 말일로 만료합니다.
 */
function addMonths(start: Ymd, months: number): Ymd {
  const total = start.m - 1 + months
  const y = start.y + Math.floor(total / 12)
  const m = (total % 12) + 1
  return { y, m, d: Math.min(start.d, daysInMonth(y, m)) }
}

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

// ─────────────────────────────────────────────────────────────
// 처분 종류
// ─────────────────────────────────────────────────────────────

/**
 * 처분 종류에 따라 세 가지가 갈립니다.
 *   preAppeal  — 행정심판을 반드시 거쳐야 하는지
 *   actApplies — 「행정심판법」의 기간 규정이 적용되는지
 *   기간 자체
 *
 * 국세·관세는 「행정심판법」 적용이 배제되고(국세기본법 제56조 제1항)
 * 심사청구·심판청구라는 별도 절차를 따르므로, 90일/180일을 그대로
 * 대입하면 틀린 날짜가 나옵니다. 그래서 별도 종류로 둡니다.
 *
 * 공무원 징계도 행정심판이 아니라 소청심사이고, 기간은 처분사유 설명서를
 * 받은 날부터 30일입니다(국가공무원법 제76조 제1항). 180일 한도는 없습니다.
 */
export type DispositionKind = 'general' | 'driversLicense' | 'publicOfficer' | 'tax' | 'customs'

export interface DispositionPreset {
  key: DispositionKind
  /** 행정심판(또는 그에 갈음하는 절차)을 반드시 거쳐야 하는지 */
  mandatoryPreAppeal: boolean
  /** 필요적 전치의 근거 조문 */
  preAppealStatute: string | null
  /** 「행정심판법」의 기간 규정이 적용되는지 */
  adminAppealActApplies: boolean
  /** 적용되지 않는 경우, 그 근거와 대신 적용되는 조문 */
  altStatute: string | null
  /** 안 날(통지받은 날)부터 심판을 청구할 수 있는 기간(일) */
  appealDays: 30 | 90
  /** 결정을 받은 뒤의 소송 기간을 따로 정한 조문 — 행정소송법 제20조 대신 적용 */
  suitAfterStatute: string | null
}

export const DISPOSITION_PRESETS: DispositionPreset[] = [
  {
    key: 'general',
    mandatoryPreAppeal: false,
    preAppealStatute: null,
    adminAppealActApplies: true,
    altStatute: null,
    appealDays: 90,
    suitAfterStatute: null,
  },
  {
    key: 'driversLicense',
    mandatoryPreAppeal: true,
    preAppealStatute: '도로교통법 제142조',
    adminAppealActApplies: true,
    altStatute: null,
    appealDays: 90,
    suitAfterStatute: null,
  },
  {
    key: 'publicOfficer',
    mandatoryPreAppeal: true,
    preAppealStatute: '국가공무원법 제16조 제1항',
    adminAppealActApplies: false,
    altStatute: '국가공무원법 제76조 제1항',
    appealDays: 30,
    suitAfterStatute: null,
  },
  {
    key: 'tax',
    mandatoryPreAppeal: true,
    preAppealStatute: '국세기본법 제56조 제2항',
    adminAppealActApplies: false,
    altStatute: '국세기본법 제61조 제1항 · 제68조 제1항',
    appealDays: 90,
    suitAfterStatute: '국세기본법 제56조 제3항',
  },
  {
    key: 'customs',
    mandatoryPreAppeal: true,
    preAppealStatute: '관세법 제120조 제2항',
    adminAppealActApplies: false,
    altStatute: '관세법 제121조',
    appealDays: 90,
    suitAfterStatute: '관세법 제120조 제3항',
  },
]

export function findPreset(kind: DispositionKind): DispositionPreset {
  const found = DISPOSITION_PRESETS.find(p => p.key === kind)
  if (!found) throw new Error(`알 수 없는 처분 종류입니다: ${kind}`)
  return found
}

// ─────────────────────────────────────────────────────────────
// 청구 유형
// ─────────────────────────────────────────────────────────────

/**
 * 심판과 소송에서 부작위의 취급이 정반대입니다.
 *
 *   행정심판  무효등확인 ✗기간   부작위 ✗기간  (제27조 제7항 — 둘 다 제외)
 *   행정소송  무효등확인 ✗기간   부작위 ✓기간  (제38조 — 제2항만 제20조 준용)
 *
 * 이 비대칭을 놓치면 부작위 사건 이용자가 소송에도 기한이 없다고
 * 믿게 됩니다. 아래 두 함수로 분리해 두고 테스트로 고정합니다.
 */
export type ClaimType = 'revocation' | 'nullity' | 'inaction'

/** 행정심판에 기간 제한이 없는 청구인지 — 행정심판법 제27조 제7항 */
export function appealHasNoTimeLimit(claim: ClaimType): boolean {
  return claim === 'nullity' || claim === 'inaction'
}

/** 행정소송에 제소기간이 없는 소송인지 — 행정소송법 제38조 제1항 */
export function suitHasNoTimeLimit(claim: ClaimType): boolean {
  return claim === 'nullity'
}

// ─────────────────────────────────────────────────────────────
// 결과 모델
// ─────────────────────────────────────────────────────────────

export type RouteStatus =
  | 'open' // 지금 청구·제기할 수 있음
  | 'expired' // 기한이 지남
  | 'noLimit' // 기간 제한이 없음
  | 'needInput' // 계산에 필요한 날짜가 없음
  | 'needStart' // 가장 긴 한도만 알 뿐, 먼저 끝나는 90일의 시작일을 모름
  | 'needAppealFirst' // 심판을 먼저 거쳐야 낼 수 있음
  | 'outOfScope' // 이 계산기가 다루지 않는 절차

/** 마감을 결정한 한도. 두 한도 중 먼저 오는 날이 실제 마감입니다. */
export type LimitKey =
  | 'known30' // 처분사유 설명서를 받은 날부터 30일 (소청심사)
  | 'known90' // 안 날부터 90일
  | 'noticed' // 행정청이 알린 기간 (제27조 제5항)
  | 'disposition180' // 있었던 날부터 180일
  | 'ruling90' // 재결서 정본 송달일부터 90일
  | 'disposition1y' // 있은 날부터 1년
  | 'ruling1y' // 재결이 있은 날부터 1년

export interface Limit {
  key: LimitKey
  date: string
  statute: string
  /** 말일이 주말이라 미룬 경우, 원래 말일 */
  movedFrom?: string
}

export interface AdminRouteResult {
  key: 'adminAppeal' | 'suit'
  status: RouteStatus
  /** 실제 마감일 — 아래 limits 중 가장 이른 날 */
  deadline: string | null
  /** 기준일 기준 남은 일수. 당일이면 0, 지났으면 음수 */
  daysLeft: number | null
  /** 마감을 결정한 한도 */
  binding: LimitKey | null
  /** 동시에 돌아가는 한도들 — 하나만 보여주면 오해를 부릅니다 */
  limits: Limit[]
  statute: string
}

export interface AdminDeadlineInput {
  /** 기준일 (오늘) */
  today: string
  kind: DispositionKind
  claimType: ClaimType
  /** 처분이 있음을 알게 된 날 (통지받은 날) */
  knownDate?: string
  /** 처분이 있었던 날 */
  dispositionDate?: string
  /**
   * 행정청이 알린 청구기간(일). 90일보다 길게 잘못 알린 경우에만 의미가
   * 있습니다 — 행정심판법 제27조 제5항.
   */
  noticedPeriodDays?: number
  /** 행정청이 청구기간을 알리지 않았는지 — 제27조 제6항 */
  periodNotNotified?: boolean
  /** 행정심판을 청구해 재결을 받았는지 */
  wentThroughAppeal?: boolean
  /** 재결서 정본을 송달받은 날 — 행정소송법 제20조 제1항 단서 */
  rulingServedDate?: string
  /** 재결이 있은 날 — 행정소송법 제20조 제2항 괄호 */
  rulingDate?: string
}

export interface AdminDeadlineReport {
  routes: AdminRouteResult[]
  /** 행정심판(또는 그에 갈음하는 절차)을 반드시 거쳐야 하는지 */
  mandatoryPreAppeal: boolean
  mandatoryPreAppealStatute: string | null
  /** 「행정심판법」이 적용되지 않는 처분인지 (공무원 징계·국세·관세) */
  outsideAdminAppealAct: boolean
  altStatute: string | null
  /** 화면에서 번역해 보여줄 주의사항 키 */
  warnings: WarningKey[]
}

/**
 * 주의사항은 키로만 돌려줍니다. 문구를 여기에 두면 번역할 수 없습니다.
 * 화면에서 키를 사전 문구로 바꿔 표시합니다.
 */
export type WarningKey =
  | 'mandatoryPreAppeal' // 심판을 거치지 않으면 소송이 각하됩니다
  | 'outsideAct' // 국세·관세는 별도 절차입니다
  | 'officerAppeal' // 공무원 징계는 소청심사 30일입니다
  | 'preAppealException' // 60일이 지나도 재결이 없으면 소송을 낼 수 있습니다
  | 'taxDecisionDelay' // 결정기간이 지나면 결정 전에도 소송을 낼 수 있습니다
  | 'futureDate' // 입력한 날이 오늘 이후입니다
  | 'unchangeable' // 불변기간이라 늘릴 수 없습니다
  | 'forceMajeure' // 불가항력 예외가 있습니다
  | 'justCause' // 180일·1년에는 "정당한 사유" 예외가 있습니다
  | 'notNotified' // 기간을 알리지 않은 경우 180일이 적용됩니다
  | 'misNotified' // 더 길게 잘못 알린 경우 그 기간도 유효합니다
  | 'inactionSuit' // 부작위는 소송에만 기간이 있습니다
  | 'nullityNoLimit' // 무효확인은 기간 제한이 없습니다
  | 'inactionSuitStart' // 부작위위법확인소송의 기산점은 판례 영역입니다
  | 'dispositionality' // 처분성 판단은 자동화하지 않았습니다
  | 'holidays' // 공휴일 미반영

// ─────────────────────────────────────────────────────────────
// 계산
// ─────────────────────────────────────────────────────────────

/** 여러 한도 중 가장 이른 날이 실제 마감입니다. */
function earliest(limits: Limit[]): Limit | null {
  if (limits.length === 0) return null
  return limits.reduce((min, l) => (toUTC(parseDate(l.date)) < toUTC(parseDate(min.date)) ? l : min))
}

function makeLimit(key: LimitKey, end: Ymd, statute: string): Limit {
  const moved = shiftWeekend(end)
  const limit: Limit = { key, date: format(moved), statute }
  if (diffDays(end, moved) > 0) limit.movedFrom = format(end)
  return limit
}

/** 'needStart' 를 붙이는 한도 — 90일보다 길어서 혼자서는 마감일이 될 수 없는 것 */
const OUTER_LIMITS: LimitKey[] = ['disposition180', 'disposition1y', 'ruling1y']

/**
 * 한도들로 상태를 정합니다.
 *
 * 긴 한도(180일·1년)만 있으면 실제 마감은 그보다 이를 수 있습니다.
 * 그 날짜를 마감일로 보여 주면 90일을 놓치게 되므로 needStart 로 돌려줍니다.
 * 긴 한도마저 지났으면 시작일을 몰라도 기한이 지난 것은 분명합니다.
 */
function judge(limits: Limit[], today: Ymd, outerIsDeadline = false): RouteStatus {
  const bind = earliest(limits)
  if (!bind) return 'needInput'
  if (diffDays(today, parseDate(bind.date)) < 0) return 'expired'
  if (!outerIsDeadline && limits.every(l => OUTER_LIMITS.includes(l.key))) return 'needStart'
  return 'open'
}

function route(
  key: AdminRouteResult['key'],
  statute: string,
  status: RouteStatus,
  limits: Limit[],
  today: Ymd,
): AdminRouteResult {
  const bind = status === 'open' || status === 'expired' ? earliest(limits) : null
  return {
    key,
    statute,
    status,
    limits,
    deadline: bind ? bind.date : null,
    daysLeft: bind ? diffDays(today, parseDate(bind.date)) : null,
    binding: bind ? bind.key : null,
  }
}

/**
 * 행정심판 청구기간 — 행정심판법 제27조.
 *
 * 제1항(90일)과 제3항(180일)이 동시에 돌아가고 먼저 오는 날이 마감입니다.
 * 다만 제6항에 따라 행정청이 기간을 알리지 않았으면 제1항이 걸리지 않아
 * 180일만 남습니다. 제5항의 잘못 알림은 90일을 그 기간으로 대체합니다.
 */
function buildAppealRoute(input: AdminDeadlineInput, preset: DispositionPreset, today: Ymd): AdminRouteResult {
  const STATUTE = preset.adminAppealActApplies ? '행정심판법 제27조' : (preset.altStatute ?? '')

  if (appealHasNoTimeLimit(input.claimType) && preset.adminAppealActApplies) {
    return route('adminAppeal', '행정심판법 제27조 제7항', 'noLimit', [], today)
  }

  // 행정심판법 밖의 절차는 기간 제한이 없다고도, 처분일부터 센다고도 말할 수 없습니다.
  if (!preset.adminAppealActApplies && input.claimType === 'inaction') {
    return route('adminAppeal', STATUTE, 'outOfScope', [], today)
  }

  if (!preset.adminAppealActApplies) {
    // 공무원 징계 30일, 국세·관세 90일. 180일 한도와 알림 특례(제27조 제5항·제6항)가 없습니다.
    const own = input.knownDate
      ? [
          makeLimit(
            preset.appealDays === 30 ? 'known30' : 'known90',
            addDays(parseDate(input.knownDate), preset.appealDays),
            STATUTE,
          ),
        ]
      : []
    return route('adminAppeal', STATUTE, judge(own, today), own, today)
  }

  const limits: Limit[] = []

  // 제6항 — 기간을 알리지 않았으면 제1항의 90일이 걸리지 않습니다.
  if (input.knownDate && !input.periodNotNotified) {
    const known = parseDate(input.knownDate)
    if (input.noticedPeriodDays !== undefined && input.noticedPeriodDays > 90) {
      // 제5항 — 더 길게 잘못 알린 경우 그 기간 내 청구도 적법합니다.
      limits.push(makeLimit('noticed', addDays(known, input.noticedPeriodDays), '행정심판법 제27조 제5항'))
    } else {
      limits.push(makeLimit('known90', addDays(known, 90), '행정심판법 제27조 제1항'))
    }
  }

  if (input.dispositionDate) {
    limits.push(
      makeLimit('disposition180', addDays(parseDate(input.dispositionDate), 180), '행정심판법 제27조 제3항'),
    )
  }

  return route('adminAppeal', STATUTE, judge(limits, today, input.periodNotNotified), limits, today)
}

/**
 * 행정소송 제소기간 — 행정소송법 제20조.
 *
 * 심판을 거쳤는지에 따라 기산점이 통째로 바뀝니다(제1항 단서·제2항 괄호).
 * 거쳤으면 처분일이 아니라 재결서 송달일·재결일이 기준입니다.
 */
function buildSuitRoute(input: AdminDeadlineInput, preset: DispositionPreset, today: Ymd): AdminRouteResult {
  if (suitHasNoTimeLimit(input.claimType)) {
    return route('suit', '행정소송법 제38조 제1항', 'noLimit', [], today)
  }

  // 재결을 거치지 않은 소송은 각하될 수 있으므로 날짜를 보여 주지 않습니다.
  if (preset.mandatoryPreAppeal && !input.wentThroughAppeal) {
    return route('suit', preset.preAppealStatute ?? '행정소송법 제18조 제1항', 'needAppealFirst', [], today)
  }

  const limits: Limit[] = []

  /**
   * 부작위는 다툴 「처분」자체가 없어 "처분등이 있음을 안 날"이라는
   * 기산점이 성립하지 않습니다. 심판을 거쳤으면 재결서 송달일이라는
   * 확정된 기산점이 생기지만, 거치지 않았으면 기산점 판단이 판례
   * 영역으로 넘어갑니다.
   *
   * 이때 처분일을 대신 끼워 넣으면 근거 없는 날짜가 화면에 찍히고,
   * "자동 계산하지 않았습니다"라는 안내와 정면으로 모순됩니다.
   * 그래서 계산하지 않고 비워 둡니다.
   */
  if (input.claimType === 'inaction' && !input.wentThroughAppeal) {
    return route('suit', '행정소송법 제38조 제2항', 'outOfScope', [], today)
  }

  if (input.wentThroughAppeal) {
    // 제20조 제1항 단서 — 재결서 정본을 송달받은 날부터 기산
    if (input.rulingServedDate) {
      limits.push(
        makeLimit(
          'ruling90',
          addDays(parseDate(input.rulingServedDate), 90),
          preset.suitAfterStatute ?? '행정소송법 제20조 제1항 단서',
        ),
      )
    }
    // 제20조 제2항 괄호 — 재결이 있은 날부터 1년. 국세·관세에는 이 한도가 없습니다.
    if (input.rulingDate && !preset.suitAfterStatute) {
      limits.push(makeLimit('ruling1y', addMonths(parseDate(input.rulingDate), 12), '행정소송법 제20조 제2항'))
    }
  } else {
    if (input.knownDate) {
      limits.push(makeLimit('known90', addDays(parseDate(input.knownDate), 90), '행정소송법 제20조 제1항'))
    }
    if (input.dispositionDate) {
      limits.push(
        makeLimit('disposition1y', addMonths(parseDate(input.dispositionDate), 12), '행정소송법 제20조 제2항'),
      )
    }
  }

  const statute = (input.wentThroughAppeal && preset.suitAfterStatute) || '행정소송법 제20조'
  return route('suit', statute, judge(limits, today), limits, today)
}

/**
 * 지금 열려 있는 절차와 각각의 마감일을 한 번에 정리합니다.
 *
 * 기한이 지난 절차도 목록에서 빼지 않고 expired 로 남깁니다.
 * "없다"와 "놓쳤다"는 이용자에게 전혀 다른 정보이기 때문입니다.
 */
export function buildAdminDeadlineReport(input: AdminDeadlineInput): AdminDeadlineReport {
  const today = parseDate(input.today)
  const preset = findPreset(input.kind)
  const warnings: WarningKey[] = []

  const routes = [buildAppealRoute(input, preset, today), buildSuitRoute(input, preset, today)]

  const act = preset.adminAppealActApplies
  const officer = preset.key === 'publicOfficer'
  const appealed = input.wentThroughAppeal === true
  // 무효확인소송에는 행정심판전치가 준용되지 않습니다(행정소송법 제38조 제1항).
  const mustAppealFirst = preset.mandatoryPreAppeal && input.claimType !== 'nullity'

  const entered = [
    input.knownDate,
    input.dispositionDate,
    appealed ? input.rulingServedDate : undefined,
    appealed ? input.rulingDate : undefined,
  ]
  if (entered.some(d => d && diffDays(today, parseDate(d)) > 0)) warnings.push('futureDate')

  if (mustAppealFirst) warnings.push('mandatoryPreAppeal')
  if (mustAppealFirst && !appealed) warnings.push(preset.suitAfterStatute ? 'taxDecisionDelay' : 'preAppealException')
  if (!act) warnings.push(officer ? 'officerAppeal' : 'outsideAct')

  if (act && input.claimType === 'nullity') warnings.push('nullityNoLimit')
  if (act && input.claimType === 'inaction') {
    warnings.push('inactionSuit')
    if (!appealed) warnings.push('inactionSuitStart')
  }

  // 아래 특례는 모두 행정심판법 제27조의 것이라 다른 절차에는 붙이지 않습니다.
  if (act && input.periodNotNotified) warnings.push('notNotified')
  if (act && input.noticedPeriodDays !== undefined && input.noticedPeriodDays > 90) warnings.push('misNotified')
  if (act) warnings.push('unchangeable', 'forceMajeure', 'justCause')

  warnings.push('dispositionality', 'holidays')

  return {
    routes,
    mandatoryPreAppeal: mustAppealFirst,
    mandatoryPreAppealStatute: mustAppealFirst ? preset.preAppealStatute : null,
    outsideAdminAppealAct: !act,
    altStatute: preset.altStatute,
    warnings,
  }
}
