/**
 * 소멸시효 — 언제까지 청구할 수 있는지
 *
 * 근거 조문은 국가법령정보센터 현행 원문과 대조했습니다 (2026-12-22).
 *
 * 계산 방식: 첫날을 넣지 않으므로(민법 제157조) 시작일의 N년(개월) 뒤 같은 날이
 * 마지막 날입니다. 그 달에 같은 날이 없으면 그 달의 말일로 봅니다(제160조).
 * 마지막 날이 토요일·일요일이면 다음 월요일에 끝납니다(제161조).
 * 공휴일은 해마다 달라 반영하지 않고 화면에서 따로 알립니다.
 */

export interface Limitation {
  id: string
  label: string
  /** 시작일로 넣을 날짜가 무엇인지 */
  startLabel: string
  months: number
  legalBasis: string
  description: string
}

export const LIMITATIONS: Limitation[] = [
  {
    id: 'wage',
    label: '임금',
    startLabel: '임금을 받기로 한 날',
    months: 36,
    legalBasis: '근로기준법 제49조',
    description: '밀린 임금은 달마다 따로 시효가 진행됩니다. 여러 달이 밀렸다면 임금체불 계산기로 달마다 나누어 볼 수 있습니다.',
  },
  {
    id: 'severance',
    label: '퇴직금',
    startLabel: '퇴직한 날',
    months: 36,
    legalBasis: '근로자퇴직급여 보장법 제10조',
    description: '퇴직금을 받을 권리는 3년간 행사하지 않으면 사라집니다.',
  },
  {
    id: 'general',
    label: '빌려준 돈 등 일반 채권',
    startLabel: '돈을 갚기로 한 날',
    months: 120,
    legalBasis: '민법 제162조 제1항',
    description: '개인 사이에 빌려준 돈처럼 따로 정한 기간이 없는 채권입니다.',
  },
  {
    id: 'deposit',
    label: '전세금·보증금 반환',
    startLabel: '계약이 끝난 날',
    months: 120,
    legalBasis: '민법 제162조 제1항',
    description: '계약이 끝난 뒤에도 그 집을 계속 점유하고 있으면 시효가 다르게 판단될 수 있습니다.',
  },
  {
    id: 'rent',
    label: '월세(차임)',
    startLabel: '월세를 받기로 한 날',
    months: 36,
    legalBasis: '민법 제163조 제1호',
    description: '1년 이내의 기간으로 정한 사용료에 적용됩니다. 달마다 따로 진행됩니다.',
  },
  {
    id: 'interest',
    label: '이자',
    startLabel: '이자를 받기로 한 날',
    months: 36,
    legalBasis: '민법 제163조 제1호',
    description: '1년 이내의 기간으로 정한 이자에 적용됩니다. 원금의 시효와는 따로 계산합니다.',
  },
  {
    id: 'goods',
    label: '농산물·물건 값',
    startLabel: '돈을 받기로 한 날',
    months: 36,
    legalBasis: '민법 제163조 제6호',
    description: '생산자나 상인이 판 생산물과 상품의 값입니다. 농민이 농산물을 팔고 받지 못한 돈에도 적용될 수 있습니다.',
  },
  {
    id: 'commercial',
    label: '장사·사업 거래로 생긴 채권',
    startLabel: '돈을 받기로 한 날',
    months: 60,
    legalBasis: '상법 제64조',
    description: '다른 법에 더 짧은 기간이 있으면 그 기간을 따릅니다. 물건 값과 공사 대금은 3년입니다(민법 제163조).',
  },
  {
    id: 'tort-known',
    label: '손해배상(불법행위) — 안 날 기준',
    startLabel: '손해와 가해자를 안 날',
    months: 36,
    legalBasis: '민법 제766조 제1항',
    description: '안 날부터 3년과 행위가 있은 날부터 10년 가운데 먼저 끝나는 날이 기준입니다. 미성년자 성폭력 피해는 성년이 될 때까지 시효가 진행되지 않습니다(제3항).',
  },
  {
    id: 'tort-occurred',
    label: '손해배상(불법행위) — 행위일 기준',
    startLabel: '불법행위가 있은 날',
    months: 120,
    legalBasis: '민법 제766조 제2항',
    description: '안 날부터 3년이 먼저 끝나면 그날이 기준입니다. 두 항목을 모두 계산해 볼 수 있습니다.',
  },
  {
    id: 'medical-known',
    label: '의료 과실 손해배상 — 안 날 기준',
    startLabel: '손해와 가해자를 안 날',
    months: 36,
    legalBasis: '민법 제766조 제1항',
    description: '의료 과실도 불법행위로 청구하면 3년과 10년 가운데 먼저 끝나는 날이 기준입니다.',
  },
  {
    id: 'medical-occurred',
    label: '의료 과실 손해배상 — 행위일 기준',
    startLabel: '의료 행위가 있은 날',
    months: 120,
    legalBasis: '민법 제766조 제2항',
    description: '안 날부터 3년이 먼저 끝나면 그날이 기준입니다. 두 항목을 모두 계산해 볼 수 있습니다.',
  },
  {
    id: 'lodging-food',
    label: '숙박료·음식값',
    startLabel: '돈을 받기로 한 날',
    months: 12,
    legalBasis: '민법 제164조 제1호',
    description: '숙박업소와 음식점이 손님에게 받을 돈입니다.',
  },
  {
    id: 'transport',
    label: '물건 운송료',
    startLabel: '운송료를 받기로 한 날',
    months: 12,
    legalBasis: '상법 제147조 · 제122조',
    description: '운송인이 물건을 옮겨 주고 받을 운임입니다.',
  },
  {
    id: 'promissory-note',
    label: '약속어음(발행인에게 청구)',
    startLabel: '어음의 만기일',
    months: 36,
    legalBasis: '어음법 제77조 제1항 제8호 · 제70조',
    description: '배서인 등 다른 사람에게 청구할 때는 기간이 더 짧습니다.',
  },
  {
    id: 'check',
    label: '수표(발행인 등에게 청구)',
    startLabel: '수표 제시기간이 끝난 날',
    months: 6,
    legalBasis: '수표법 제51조',
    description: '수표를 은행에 내야 하는 기간이 지난 때부터 6개월입니다.',
  },
]

export interface LimitationCalc {
  item: Limitation
  expiry: string
  /** 0이면 오늘이 마지막 날, 음수면 지남 */
  daysLeft: number
  expired: boolean
}

export function findLimitation(id: string): Limitation {
  const item = LIMITATIONS.find((l) => l.id === id)
  if (!item) throw new Error(`알 수 없는 소멸시효 항목입니다: ${id}`)
  return item
}

/** 타임존 영향을 받지 않도록 UTC로만 계산합니다. */
function parse(date: string): Date {
  const parsed = new Date(`${date}T00:00:00Z`)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(parsed.getTime()) || format(parsed) !== date) {
    throw new Error(`날짜 형식이 올바르지 않습니다: ${date}`)
  }
  return parsed
}

function format(date: Date): string {
  return date.toISOString().slice(0, 10)
}

export function calcLimitation(id: string, startDate: string, today: string): LimitationCalc {
  const item = findLimitation(id)
  const start = parse(startDate)
  const year = start.getUTCFullYear()
  const month = start.getUTCMonth() + item.months
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
  const expiry = new Date(Date.UTC(year, month, Math.min(start.getUTCDate(), lastDay)))
  const day = expiry.getUTCDay()
  if (day === 6 || day === 0) expiry.setUTCDate(expiry.getUTCDate() + (day === 6 ? 2 : 1))
  const daysLeft = Math.round((expiry.getTime() - parse(today).getTime()) / 86_400_000)
  return { item, expiry: format(expiry), daysLeft, expired: daysLeft < 0 }
}
