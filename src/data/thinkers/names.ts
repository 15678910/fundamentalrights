// 설명 글에 나오는 외국인 이름과 원어. 한 화면에서 처음 나올 때 한 번만 이름 뒤 괄호에 붙인다.
// 글에 적힌 모양 그대로 적고, 사상가 자신이면 끝에 이름표(id)를 적는다.
export const foreignNames: [name: string, original: string, id?: string][] = [
  ["암베드카르", "B. R. Ambedkar", "ambedkar"],
  ["울스턴크래프트", "Mary Wollstonecraft", "wollstonecraft"],
  ["베카리아", "Cesare Beccaria", "beccaria"],
  ["장 칼라스", "Jean Calas"],
  ["학자 대성", "戴聖"],
  ["시드니 웹", "Sidney Webb"],
  ["스탈린", "Stalin"],
  ["아마르티아 센", "Amartya Sen"],
  ["캉유웨이", "康有爲"],
  ["쑨원", "孫文"],
  ["후스", "胡適"],
  ["제퍼슨", "Thomas Jefferson"],
  ["코델 헐", "Cordell Hull"],
  ["세일라 벤하비브", "Seyla Benhabib"],
  ["예카테리나 2세", "Ekaterina II"],
  ["마저리 프라이", "Margery Fry"],
  ["수전 앤서니", "Susan B. Anthony"],
  ["엔더스", "Christoph Enders"],
  ["마이클먼", "Frank Michelman"],
  ["앳킨슨", "C. M. Atkinson"],
  ["옴스테드", "Olmstead"],
];

/** 한 화면에 하나씩 만들어, 글을 보이는 차례대로 넘긴다. 제목에 원어가 이미 나온 사상가는 shown에 적는다. */
export function nameMarker(shown: string[] = []) {
  const left = foreignNames.filter(([, , id]) => !id || !shown.includes(id));
  return (text: string) => {
    for (const x of [...left]) {
      const at = text.indexOf(x[0]);
      if (at < 0) continue;
      const end = at + x[0].length;
      text = `${text.slice(0, end)}(${x[1]})${text.slice(end)}`;
      left.splice(left.indexOf(x), 1);
    }
    return text;
  };
}
