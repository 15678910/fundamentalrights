import type { ClaimType, DispositionKind, LimitKey, RouteStatus, WarningKey } from "../../lib/law-help/admin-deadline";

export const ADMIN_KINDS: Record<DispositionKind, string> = {
  general: "일반 처분 (영업정지, 과징금, 인허가 거부 등)",
  driversLicense: "운전면허 (취소·정지)",
  publicOfficer: "공무원 징계·불리한 처분",
  tax: "국세 (세금 부과·경정 거부 등)",
  customs: "관세",
};

export const ADMIN_CLAIMS: Record<ClaimType, string> = {
  revocation: "처분을 취소해 달라 (취소)",
  nullity: "처분이 무효임을 확인해 달라 (무효등확인)",
  inaction: "신청했는데 아무 응답이 없다 (부작위)",
};

export const ADMIN_SUIT = "행정소송 제기";

/** 심판 단계의 이름은 처분 종류마다 다릅니다. */
export const ADMIN_APPEALS: Record<DispositionKind, string> = {
  general: "행정심판 청구",
  driversLicense: "행정심판 청구",
  publicOfficer: "소청심사 청구",
  tax: "심사청구·심판청구",
  customs: "심사청구·심판청구",
};

export const ADMIN_STATUS: Record<RouteStatus, string> = {
  open: "지금 할 수 있습니다",
  expired: "기한이 지났습니다",
  noLimit: "기간 제한이 없습니다",
  needInput: "날짜를 입력하면 계산합니다",
  needStart: "실제 마감은 더 이를 수 있습니다. 시작일을 입력하면 정확히 계산합니다",
  needAppealFirst: "먼저 거쳐야 하는 절차가 있어 아직 낼 수 없습니다",
  outOfScope: "이 계산기가 계산하지 않습니다",
};

export const ADMIN_LIMITS: Record<LimitKey, string> = {
  known30: "처분사유 설명서를 받은 날(또는 처분을 안 날)부터 30일",
  known90: "알게 된 날부터 90일",
  noticed: "행정청이 알린 기간",
  disposition180: "처분이 있었던 날부터 180일",
  ruling90: "재결서(결정서)를 받은 날부터 90일",
  disposition1y: "처분이 있은 날부터 1년",
  ruling1y: "재결이 있은 날부터 1년",
};

export const ADMIN_WARNINGS: Record<WarningKey, string> = {
  mandatoryPreAppeal: "행정심판이나 그에 해당하는 절차(공무원은 소청심사, 국세·관세는 심사청구·심판청구)를 반드시 거쳐야 하는 처분입니다. 건너뛰고 낸 소송은 각하될 수 있습니다.",
  outsideAct:
    "국세·관세 처분에는 「행정심판법」이 적용되지 않습니다. 여기 계산된 심판 기한은 심사청구·심판청구 기준이며, 180일 한도는 적용되지 않습니다.",
  officerAppeal:
    "공무원 징계 등은 행정심판이 아니라 소청심사로 다투며, 기간은 90일이 아니라 30일입니다(국가공무원법 제76조 제1항). 이 계산은 국가공무원 기준입니다. 지방공무원과 교원은 다른 법률이 적용되므로 처분서의 안내에서 확인할 수 있습니다.",
  preAppealException:
    "심판을 청구하고 60일이 지나도 재결이 없으면 재결을 기다리지 않고 소송을 낼 수 있습니다. 그 밖에도 법에 정한 예외가 있습니다(행정소송법 제18조 제2항·제3항).",
  taxDecisionDelay:
    "정해진 결정기간 안에 결정 통지를 받지 못하면, 통지를 받기 전이라도 그 기간이 지난 날부터 소송을 낼 수 있습니다(국세기본법 제56조 제3항, 관세법 제120조 제3항).",
  futureDate: "입력한 날짜 가운데 오늘 이후인 날이 있습니다. 날짜를 잘못 적었는지 확인할 수 있습니다.",
  unchangeable: "행정심판 90일과 행정소송 90일은 불변기간이어서 법원이나 행정청이 늘려 줄 수 없습니다.",
  forceMajeure:
    "천재지변 등 불가항력으로 기간을 지키지 못한 경우에는 그 사유가 사라진 날부터 14일(국외에서는 30일) 이내에 청구할 수 있습니다(행정심판법 제27조 제2항).",
  justCause:
    "180일과 1년에는 ‘정당한 사유’가 있으면 예외가 인정될 수 있습니다. 무엇이 정당한 사유인지는 판례로 판단되는 영역이라 이 계산기가 판정하지 않습니다.",
  notNotified:
    "행정청이 청구기간을 알리지 않은 경우에는 90일이 적용되지 않고 180일 안에 청구할 수 있습니다(행정심판법 제27조 제6항).",
  misNotified:
    "행정청이 90일보다 긴 기간으로 잘못 알린 경우, 그 기간 안에 한 청구는 90일 안에 한 것으로 봅니다(행정심판법 제27조 제5항).",
  inactionSuit:
    "부작위는 행정심판에는 기간 제한이 없지만, 부작위위법확인소송에는 제소기간이 적용됩니다(행정소송법 제38조 제2항이 제20조를 준용).",
  nullityNoLimit:
    "무효등확인은 행정심판과 행정소송 모두 기간 제한이 없습니다(행정심판법 제27조 제7항, 행정소송법 제38조 제1항). 다만 무효로 인정되는 범위가 좁아, 취소소송의 기간이 남아 있다면 함께 검토하는 편이 안전합니다.",
  inactionSuitStart:
    "행정심판을 거치지 않은 부작위위법확인소송의 기간을 언제부터 세는지는 판례로 판단되는 영역이라 자동으로 계산하지 않았습니다.",
  dispositionality:
    "다투려는 대상이 ‘처분’에 해당하는지는 판례 영역이라 이 계산기가 판단하지 않습니다. 처분이 아니면 심판·소송이 각하될 수 있습니다.",
  holidays: "마지막 날이 토요일·일요일이면 다음 월요일로 계산했습니다. 공휴일은 반영하지 않았습니다. 계산된 날짜보다 여유 있게 제출하는 편이 안전합니다.",
};
