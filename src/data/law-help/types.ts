/** 절차 안내의 한 단계 */
export interface Step {
  title: string
  summary: string
  details: string[]
  tips: string[]
  /** 준비 서류. 없으면 빈 배열 */
  docs: string[]
  /** 걸리는 시간(대략) */
  time: string
}

export type AudienceId = 'worker' | 'farmer' | 'disabled' | 'migrant'
