import type { AudienceId } from "./types";

export type StepsId = "civil" | "criminal" | "admin";

export interface Audience {
  id: AudienceId;
  icon: string;
  name: string;
  /** 이런 일이 있을 때 */
  situations: string[];
  steps: { id: StepsId; why: string }[];
  /** calculators.ts의 slug */
  calculators: string[];
  /** 국가법령정보센터의 정식 법령 이름 */
  laws: string[];
}

export const AUDIENCES: Audience[] = [
  {
    id: "worker",
    icon: "🛠️",
    name: "노동자",
    situations: ["임금·퇴직금을 못 받았을 때", "일하다 다쳤을 때", "갑자기 해고되었을 때"],
    steps: [
      { id: "civil", why: "밀린 임금을 소송으로 청구할 때" },
      { id: "criminal", why: "사업주를 고소할 때" },
    ],
    calculators: ["wage", "court-fee"],
    laws: ["근로기준법", "최저임금법", "근로자퇴직급여 보장법", "임금채권보장법", "산업재해보상보험법"],
  },
  {
    id: "farmer",
    icon: "🌾",
    name: "농민",
    situations: ["농산물 값을 못 받았을 때", "농지 임대차로 다툼이 있을 때", "보조금·농지 처분을 받아들이기 어려울 때"],
    steps: [
      { id: "civil", why: "못 받은 대금을 청구할 때" },
      { id: "admin", why: "행정기관의 처분에 불복할 때" },
    ],
    calculators: ["limitation", "admin", "court-fee"],
    laws: ["농지법", "농어업재해대책법", "농어업재해보험법", "농어업인의 안전보험 및 안전재해예방에 관한 법률"],
  },
  {
    id: "disabled",
    icon: "🦽",
    name: "장애인",
    situations: ["장애를 이유로 차별받았을 때", "학대·착취를 당했을 때", "장애 정도 심사나 급여 결정에 불복할 때"],
    steps: [
      { id: "admin", why: "장애 등록·급여 결정에 불복할 때" },
      { id: "criminal", why: "학대·착취를 고소할 때" },
    ],
    calculators: ["admin", "limitation", "criminal"],
    laws: [
      "장애인차별금지 및 권리구제 등에 관한 법률",
      "장애인복지법",
      "장애인활동 지원에 관한 법률",
      "장애인고용촉진 및 직업재활법",
      "발달장애인 권리보장 및 지원에 관한 법률",
    ],
  },
  {
    id: "migrant",
    icon: "🌏",
    name: "이주민",
    situations: ["임금·퇴직금을 못 받았을 때", "사업장을 옮겨야 할 때", "체류 관련 처분에 불복할 때"],
    steps: [
      { id: "civil", why: "밀린 임금이나 보증금을 청구할 때" },
      { id: "admin", why: "체류·출국 관련 처분에 불복할 때" },
    ],
    calculators: ["wage", "admin", "limitation"],
    laws: ["근로기준법", "외국인근로자의 고용 등에 관한 법률", "출입국관리법", "다문화가족지원법", "난민법"],
  },
];
