import type { AudienceId } from "./types";

/**
 * 무료 상담 창구. 공식 사이트에서 이름과 번호를 확인한 곳만 싣는다.
 * 확인하지 못한 운영시간·요금은 비워 두고, 화면에도 "확인하지 못함"으로 적는다.
 * 유료 변호사 소개·연결은 넣지 않는다(변호사법 제34조).
 */
export const CONTACTS_CHECKED = "2026-12-22";

export interface Contact {
  id: string;
  name: string;
  /** 화면에 보이는 번호 */
  phone: string;
  /** 도움받을 수 있는 일 */
  help: string;
  hours?: string;
  languages?: string;
  /** 요금·문자 상담처럼 덧붙일 말 */
  note?: string;
  audiences: AudienceId[];
  site: string;
  /** 번호를 확인한 페이지 */
  source: string;
}

const ALL: AudienceId[] = ["worker", "farmer", "disabled", "migrant"];

export const CONTACTS: Contact[] = [
  {
    id: "klac",
    name: "대한법률구조공단",
    phone: "132",
    help: "법률상담과 소송 지원(법률구조). 상담은 국민과 국내에 사는 외국인 모두 무료입니다.",
    note: "소송 지원은 소득 기준과 심사가 있습니다. 농어업인은 기준 중위소득 150% 이하, 장애인은 125% 이하가 대상이고, 외국인의 소송 지원은 원칙적으로 비용이 듭니다.",
    audiences: ALL,
    site: "https://www.klac.or.kr/",
    source: "https://www.klac.or.kr/",
  },
  {
    id: "moel",
    name: "고용노동부 고객상담센터 (노동청)",
    phone: "1350",
    help: "임금체불, 해고, 근로조건, 고용보험 상담. 사업장을 담당하는 지방고용노동관서도 안내받을 수 있습니다.",
    hours: "평일 09:00~18:00",
    languages: "한국어, 영어, 중국어",
    audiences: ["worker", "migrant", "disabled"],
    site: "https://1350.moel.go.kr/",
    source: "https://1350.moel.go.kr/home/hp/ch/callchat.do",
  },
  {
    id: "comwel",
    name: "근로복지공단",
    phone: "1588-0075",
    help: "산업재해 보상, 고용·산재보험, 대지급금 상담",
    hours: "평일 09:00~18:00",
    audiences: ["worker", "migrant"],
    site: "https://www.comwel.or.kr/",
    source: "https://www.comwel.or.kr/comwel/cust/cybr/info.jsp",
  },
  {
    id: "immigration",
    name: "외국인종합안내센터",
    phone: "1345",
    help: "체류·비자, 출입국 민원과 한국 생활 상담",
    hours: "평일 09:00~22:00 (18:00 이후에는 한국어·영어·중국어만)",
    languages: "20개 언어",
    note: "외국에서 걸 때는 +82-2-1345입니다.",
    audiences: ["migrant"],
    site: "https://www.immigration.go.kr/",
    source: "https://www.immigration.go.kr/immigration/1530/subview.do",
  },
  {
    id: "danuri",
    name: "다누리콜센터",
    phone: "1577-1366",
    help: "이주여성·다문화가족의 가정폭력 등 긴급지원과 생활 상담, 통역",
    hours: "365일 24시간",
    languages: "한국어를 포함한 15개 언어",
    audiences: ["migrant"],
    site: "https://www.liveinkorea.kr/portal/KOR/main/main.do",
    source: "https://www.liveinkorea.kr/portal/KOR/main/main.do",
  },
  {
    id: "hrdkorea",
    name: "외국인력상담센터 (한국산업인력공단)",
    phone: "1577-0071",
    help: "고용허가제(E-9 등) 외국인 노동자의 직장 생활 고충 상담",
    languages: "여러 언어",
    audiences: ["migrant"],
    site: "https://www.hrdkorea.or.kr/1/3/3/4",
    source: "https://www.hrdkorea.or.kr/1/3/3/4",
  },
  {
    id: "humanrights",
    name: "국가인권위원회 인권상담",
    phone: "1331",
    help: "국가기관 등의 인권침해, 장애·국적·성별 등을 이유로 한 차별 상담과 진정",
    hours: "평일 09:00~18:00",
    audiences: ALL,
    site: "https://www.humanrights.go.kr/",
    source: "http://www.humanrights.go.kr/eng/contents/view?contentsNo=143&menuLevel=3&menuNo=140",
  },
  {
    id: "naapd",
    name: "장애인학대 신고 (장애인권익옹호기관)",
    phone: "1644-8295",
    help: "장애인 학대·착취 신고와 가까운 기관 연결. 누구나 신고할 수 있습니다.",
    note: "전화 외에 문자와 카카오톡으로도 신고할 수 있습니다.",
    audiences: ["disabled"],
    site: "https://www.naapd.or.kr/",
    source: "https://www.naapd.or.kr/",
  },
  {
    id: "ddask",
    name: "장애인차별상담전화 (장애인차별금지추진연대, 민간단체)",
    phone: "1577-1330",
    help: "장애를 이유로 한 차별 상담",
    hours: "평일 09:00~18:00",
    note: "문자 상담 010-7322-1330",
    audiences: ["disabled"],
    site: "https://www.15771330.or.kr/information",
    source: "https://www.15771330.or.kr/information",
  },
  {
    id: "kead",
    name: "한국장애인고용공단",
    phone: "1588-1519",
    help: "장애인 취업·고용 지원 제도 안내",
    hours: "평일 09:00~18:00 (12:00~13:00 휴게)",
    audiences: ["disabled"],
    site: "https://www.kead.or.kr/",
    source: "https://www.kead.or.kr/",
  },
  {
    id: "farmland",
    name: "농지은행 (한국농어촌공사)",
    phone: "1577-7770",
    help: "농지 임대수탁, 농지연금 등 농지 제도 상담. 일반 법률상담 창구는 아닙니다.",
    audiences: ["farmer"],
    site: "https://www.fbo.or.kr/",
    source: "https://www.fbo.or.kr/",
  },
  {
    id: "call110",
    name: "국민콜 110 (국민권익위원회)",
    phone: "110",
    help: "어느 기관에 물어야 할지 모를 때 정부 민원 전체를 안내합니다.",
    hours: "365일 24시간",
    note: "통화료도 무료입니다. 화상 수어 상담은 평일 09:00~18:00입니다.",
    audiences: ALL,
    site: "https://www.acrc.go.kr/menu.es?mid=a10104060200",
    source: "https://www.acrc.go.kr/menu.es?mid=a10104060200",
  },
];

export function findContact(id: string): Contact {
  const found = CONTACTS.find((c) => c.id === id);
  if (!found) throw new Error(`알 수 없는 상담 창구입니다: ${id}`);
  return found;
}

export function contactsFor(audience: AudienceId): Contact[] {
  return CONTACTS.filter((c) => c.audiences.includes(audience));
}
