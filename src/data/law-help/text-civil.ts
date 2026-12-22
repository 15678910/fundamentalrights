import type { ProcedureKey } from "../../lib/law-help/civil-deadline";

export interface CivilText {
  label: string;
  /** 날짜 입력칸 이름: 기간을 세기 시작하는 날 */
  trigger: string;
  note: string;
  /** 기한을 넘기면 생기는 일 */
  consequence: string;
}

export const CIVIL_TEXT: Partial<Record<ProcedureKey, CivilText>> = {
  answer: {
    label: "답변서 제출",
    trigger: "소장 부본을 송달받은 날",
    note: "원고의 청구를 다투는 경우, 소장 부본을 송달받은 날부터 30일 이내에 답변서를 냅니다.",
    consequence:
      "답변서를 내지 않으면 청구를 인정한 것으로 보아 변론 없이 판결이 선고될 수 있습니다. 늦었더라도 판결 선고 전이면 제출하는 편이 낫습니다.",
  },
  paymentOrderObjection: {
    label: "지급명령 이의신청",
    trigger: "지급명령을 송달받은 날",
    note: "2주 이내에 이의신청을 하면 지급명령은 그 범위에서 효력을 잃고 보통의 소송으로 넘어갑니다.",
    consequence: "지급명령이 확정되어 확정판결과 같은 효력을 가지며, 강제집행이 가능해집니다.",
  },
  performanceOrderObjection: {
    label: "이행권고결정 이의신청",
    trigger: "이행권고결정서 등본을 송달받은 날",
    note: "소액사건에서 법원이 청구한 대로 이행하라고 권고한 결정에 대해, 2주 이내에 서면으로 이의신청을 할 수 있습니다.",
    consequence: "이행권고결정이 확정판결과 같은 효력을 가집니다(소액사건심판법 제5조의7).",
  },
  appeal: {
    label: "항소",
    trigger: "제1심 판결서를 송달받은 날",
    note: "판결서를 송달받은 날부터 2주 이내에 제1심 법원에 항소장을 냅니다. 항소장에 항소이유를 적지 않았다면, 항소기록 접수 통지를 받은 날부터 40일 이내에 항소이유서를 따로 내야 합니다(민사소송법 제402조의2).",
    consequence:
      "판결이 확정되어 더 이상 다툴 수 없게 됩니다. 항소를 했더라도 항소이유서를 기한 안에 내지 않으면 항소가 각하될 수 있습니다(제402조의3).",
  },
  finalAppeal: {
    label: "상고",
    trigger: "항소심 판결서를 송달받은 날",
    note: "상고심에는 항소심 절차가 준용되므로 기간은 항소와 같은 2주입니다.",
    consequence: "항소심 판결이 확정됩니다.",
  },
  finalAppealBrief: {
    label: "상고이유서 제출",
    trigger: "소송기록 접수 통지를 받은 날",
    note: "상고장에 상고이유를 적지 않았다면, 소송기록 접수 통지를 받은 날부터 20일 이내에 상고이유서를 내야 합니다.",
    consequence: "제출하지 않으면 상고법원이 변론 없이 판결로 상고를 기각합니다(민사소송법 제429조).",
  },
  immediateAppeal: {
    label: "즉시항고",
    trigger: "재판을 고지받은 날",
    note: "결정·명령에 대한 불복입니다. 기간이 1주로 가장 짧습니다.",
    consequence: "그 결정·명령이 확정됩니다.",
  },
};

export const CIVIL_CHECKS: string[] = [
  "서류를 받은 날은 세지 않고 다음 날부터 셉니다(민사소송법 제170조, 민법 제157조). 우편으로 받았다면 봉투에 찍힌 날짜가 아니라 실제로 받은 날짜가 기준입니다.",
  "토·일요일만 반영했고 공휴일은 반영하지 않았습니다. 계산된 날짜보다 여유 있게 제출하는 편이 안전합니다.",
  "불변기간은 법원도 늘이거나 줄일 수 없습니다(민사소송법 제172조 제1항 단서). 다만 주소가 멀리 떨어진 경우 법원이 부가기간을 정할 수 있습니다.",
  "송달받은 날에 다툼이 있으면 법원에서 송달 기록을 확인할 수 있습니다.",
];
