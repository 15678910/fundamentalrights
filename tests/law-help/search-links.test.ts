import { describe, it, expect } from 'vitest'
import { MAX_QUERY, caseSearchUrl, lawSearchUrl, lawUrl, normalizeQuery } from '../../src/lib/law-help/search-links'

describe('국가법령정보센터 연결 주소', () => {
  it('앞뒤·겹친 공백과 제어문자를 정리하고 길이를 자른다', () => {
    expect(normalizeQuery('  임금   체불\n ')).toBe('임금 체불')
    expect(normalizeQuery('가'.repeat(200))).toHaveLength(MAX_QUERY)
  })
  it('특수문자가 주소를 깨거나 다른 값을 끼워 넣지 못한다', () => {
    for (const q of ['a&b=c#d', '근로기준법 제36조', '100%?', '"><script>']) {
      for (const u of [new URL(lawSearchUrl(q)), new URL(caseSearchUrl(q))]) {
        expect(u.origin).toBe('https://www.law.go.kr')
        expect(u.searchParams.get('query')).toBe(q)
        expect([...u.searchParams.keys()]).toEqual(['query'])
        expect(u.hash).toBe('')
      }
    }
  })
  it('법령 이름 바로가기', () => {
    expect(decodeURIComponent(lawUrl('근로기준법'))).toBe('https://www.law.go.kr/법령/근로기준법')
  })
})
