/** 제안 글의 분류와 글자 수. firebase/firestore.rules의 suggestions 규칙과 같아야 한다. */
export const topics = [
  { id: "rights", label: "기본권 설명" },
  { id: "lesson", label: "수업·활동 자료" },
  { id: "quiz", label: "퀴즈" },
  { id: "issue", label: "쟁점·사례" },
  { id: "screen", label: "화면·사용법" },
  { id: "etc", label: "그 밖" },
] as const;

export const limits = { bodyMin: 5, bodyMax: 500, nameMax: 12, page: 30, honor: 500, replyMax: 300 } as const;
