# 생각의 세 걸음 Implementation Plan

> Execution: inline in this session, then one independent reviewer on the whole branch.

**Goal:** `/think/` 아래에 AI·서버 없이 '혼자 → 산파 질문 → 대화' 흐름을 거치는 주제 페이지를 만든다.

**Spec:** `docs/superpowers/specs/2026-12-21-thinking-steps-design.md` (+ 6절: 탄핵 주제 추가)

## Global Constraints
- 적은 글은 localStorage에만. 사용자 글은 `textContent`/`value`로만 화면에 넣는다(innerHTML 금지).
- 글자 18px 이상, 누르는 곳 48px 이상, 색은 CSS 변수, 375·768px 가로 넘침 없음.
- `src/content/`, `config.ts` 변경 없음. 메뉴 링크 없음. 사이트 검색·검색엔진 제외.
- push·병합 금지(소유자 승인 전).

## Review Focus
- 저장소를 못 쓰거나 기록이 깨진 경우: 화면은 처음부터 정상 동작.
- 주제가 바뀌어 저장된 선택 id가 없는 경우: 무시하고 처음부터.
- 처음 선택을 나중에 바꾼 경우: 이전 선택의 질문이 남아 보이지 않는다.
- 아이가 쓴 `<script>` 같은 글: 글자로만 보인다.
- 실존 인물 주제: 확인된 사실과 주장을 구분하고 날짜·출처를 표시한다.

## Tasks
1. **문장과 로직** — `src/data/thinking.ts`(`thinkTopics: ThinkTopic[]`), `src/lib/think.ts`(`parseRecord(raw: string | null, choiceIds: string[]): ThinkRecord`, `otherExamples(topic, chosenId)`), `tests/think.test.ts`. 시험 먼저: 모든 선택에 q1·q2·q3 세 갈래와 예시가 있다 / 깨진 JSON·모르는 id는 `{}` / 자기 선택 예시는 빠진다.
2. **화면** — `src/components/ThinkSteps.astro`, `src/pages/think/[slug].astro`, `src/pages/think/index.astro`, `BaseLayout`에 선택 속성 `hidden?: boolean`(noindex + pagefind 제외).
3. **탄핵 주제** — 출처 확인 뒤 `thinking.ts`에 추가. 사실(날짜·출처), 양쪽 이유 같은 수, 역사 사례(양방향), 판정 문장 없음.
4. **확인** — `npm run check && npm test && npm run build`, 브라우저에서 네 갈래·새로고침·지우기·375/768px.
5. **검토·저장** — 독립 검토 1회(코드 + 문장의 중립성), 고치고 브랜치에 커밋.
