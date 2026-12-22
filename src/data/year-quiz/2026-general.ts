// 2026년 퀴즈(일반) 20문제. 초등·중등·고등 문제는 여기 있는 사건을 다시 쓴다.
import type { YearQuizItem } from "./index";
import judiciary from "./2026-judiciary";
import executive from "./2026-executive";
import legislature from "./2026-legislature";

const general: YearQuizItem[] = [...judiciary, ...executive, ...legislature];

/** 같은 사건으로 다른 수준의 문제를 만든다. 분야·권리·날짜·출처는 일반 문제의 것을 그대로 쓴다. */
export function sameCase(
  id: string,
  text: Pick<YearQuizItem, "question" | "options" | "answer" | "explanation">,
): YearQuizItem {
  const found = general.find((item) => item.id === id);
  if (!found) throw new Error(`2026년 일반 퀴즈에 없는 사건: ${id}`);
  return { ...found, ...text };
}

export default general;
