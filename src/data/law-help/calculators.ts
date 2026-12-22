/** 계산기 목록. slug는 /law-help/calculators/ 아래 주소다. */
export interface CalculatorInfo {
  slug: string;
  icon: string;
  name: string;
  desc: string;
}

export const CALCULATORS: CalculatorInfo[] = [
  { slug: "wage", icon: "💰", name: "임금체불", desc: "못 받은 임금을 언제까지 청구할 수 있는지, 3배 배상 요건에 맞는지" },
  { slug: "civil", icon: "📮", name: "민사 기한", desc: "답변서, 지급명령·이행권고결정 이의신청, 항소·상고의 마감일" },
  { slug: "admin", icon: "🏛️", name: "행정 불복 기한", desc: "행정심판과 행정소송을 언제까지 낼 수 있는지" },
  { slug: "criminal", icon: "⚖️", name: "불기소 불복·공소시효", desc: "항고·재정신청 기한과 공소시효가 끝나는 날" },
  { slug: "limitation", icon: "⏳", name: "소멸시효", desc: "빌려준 돈, 보증금, 물건 값, 손해배상을 언제까지 청구할 수 있는지" },
  { slug: "court-fee", icon: "🧾", name: "인지대", desc: "소송을 낼 때 법원에 내는 인지액" },
];

export function findCalculator(slug: string): CalculatorInfo {
  const found = CALCULATORS.find((c) => c.slug === slug);
  if (!found) throw new Error(`알 수 없는 계산기입니다: ${slug}`);
  return found;
}
