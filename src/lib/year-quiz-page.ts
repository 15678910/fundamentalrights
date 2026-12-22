// 올해의 기본권 침해 사례 퀴즈 화면(/year-quiz/해/). 수준을 고르면 그 수준의 문제를 한 문제씩 보여 준다.
import type { YearQuizItem as Item, YearQuizBonus as Bonus } from "../data/year-quiz";

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const levels: Record<string, Item[]> = JSON.parse($("yq-data").textContent || "{}");
const allBonus: Bonus | null = JSON.parse($("yq-bonus").textContent || "null");
const levelButtons = [...document.querySelectorAll<HTMLButtonElement>("#yq-start [data-level]")];

let items: Item[] = [];
let bonus: Bonus | null = null;
let total = 0;
let levelName = "";
let current = 0;
let picked: number[] = [];

function line(label: string, text: string) {
  const p = document.createElement("p");
  const b = document.createElement("strong");
  b.textContent = `${label} `;
  p.append(b, text);
  return p;
}

function sourceLine(source: { label: string; url: string }) {
  const a = document.createElement("a");
  a.href = source.url;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  a.textContent = source.label;
  const p = line("출처", "");
  p.className = "yq-source";
  p.append(a);
  return p;
}

const dateText = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return `${y}년 ${m}월 ${d}일`;
};

const details = (item: Item) => [
  line(item.rightLabel ?? "침해된 기본권", item.right),
  line("판단한 날", dateText(item.decidedOn)),
  line("해설", item.explanation),
  sourceLine(item.source),
];

function bonusDetails(extra: Bonus) {
  const nodes = [...extra.points.map((p) => line(p.label, p.text)), ...extra.sources.map(sourceLine)];
  if (extra.more) {
    const a = document.createElement("a");
    a.href = `${$("yq-bonus").dataset.base}${extra.more.path}`;
    a.textContent = `${extra.more.label} →`;
    const p = document.createElement("p");
    p.className = "yq-source";
    p.append(a);
    nodes.push(p);
  }
  return nodes;
}

/** 지금 보여 줄 문제. 마지막 문제 다음은 특별 문제 */
const questionAt = (n: number) => (n < items.length ? items[n] : bonus!);

function show(id: "yq-start" | "yq-question" | "yq-result") {
  for (const s of ["yq-start", "yq-question", "yq-result"]) $(s).hidden = s !== id;
}

function showQuestion() {
  const item = questionAt(current);
  show("yq-question");
  $("yq-counter").textContent =
    current < items.length
      ? `${levelName} · ${current + 1} / ${items.length} · ${items[current].branch}`
      : "특별 문제 · 점수에는 넣지 않아요";
  $("yq-text").textContent = item.question;
  $("yq-answer").replaceChildren();
  $("yq-next").hidden = true;
  $("yq-options").replaceChildren(
    ...item.options.map((option, i) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = option;
      btn.addEventListener("click", () => choose(i));
      return btn;
    }),
  );
  $("yq-text").focus();
}

function choose(i: number) {
  const item = questionAt(current);
  picked[current] = i;
  $("yq-options")
    .querySelectorAll("button")
    .forEach((btn, n) => {
      btn.disabled = true;
      if (n === item.answer) {
        btn.classList.add("opt-correct");
        btn.textContent = `✓ ${item.options[n]}`;
      } else if (n === i) {
        btn.classList.add("opt-wrong");
        btn.textContent = `✗ ${item.options[n]}`;
      }
    });
  const verdict = document.createElement("p");
  const strong = document.createElement("strong");
  strong.textContent = i === item.answer ? "맞았어요!" : "아쉬워요. 정답에 ✓ 표시를 했어요.";
  verdict.append(strong);
  $("yq-answer").replaceChildren(verdict, ...("points" in item ? bonusDetails(item) : details(item)));
  const next = $("yq-next");
  next.textContent =
    current + 1 >= total ? "결과 보기" : current + 1 < items.length ? "다음 문제" : "특별 문제 보기";
  next.hidden = false;
  // 고른 버튼이 비활성화되면 키보드 위치를 잃으므로 다음 버튼으로 옮긴다.
  next.focus({ preventScroll: true });
}

function showResult() {
  show("yq-result");
  const score = items.filter((item, n) => picked[n] === item.answer).length;
  $("yq-score").textContent = `${levelName} ${items.length}문제 중 ${score}개를 맞혔어요`;
  $("yq-branch-score").replaceChildren(
    ...[...new Set(items.map((item) => item.branch))].map((branch) => {
      const mine = items.flatMap((item, n) => (item.branch === branch ? [picked[n] === item.answer] : []));
      const li = document.createElement("li");
      li.textContent = `${branch} ${mine.length}문제 중 ${mine.filter(Boolean).length}개`;
      return li;
    }),
  );
  const reviews = items.map((item, n) => {
    const li = document.createElement("li");
    const q = document.createElement("p");
    q.textContent = `[${item.branch}] ${item.question}`;
    const mine = picked[n] === item.answer ? "(맞음)" : `(내가 고른 답: ${item.options[picked[n]]})`;
    li.append(q, line("정답", `${item.options[item.answer]} ${mine}`), ...details(item));
    return li;
  });
  if (bonus) {
    const li = document.createElement("li");
    const q = document.createElement("p");
    q.textContent = `[특별 문제] ${bonus.question}`;
    li.append(q, line("정답", bonus.options[bonus.answer]), ...bonusDetails(bonus));
    reviews.push(li);
  }
  $("yq-review").replaceChildren(...reviews);
  $("yq-score").focus();
}

function start() {
  current = 0;
  picked = [];
  document.querySelectorAll("#yq [data-share-msg]").forEach((el) => (el.textContent = ""));
  showQuestion();
}

function startLevel(btn: HTMLButtonElement) {
  items = levels[btn.dataset.level!];
  bonus = btn.dataset.bonus ? allBonus : null;
  total = items.length + (bonus ? 1 : 0);
  levelName = btn.dataset.name!;
  history.replaceState(null, "", `?level=${btn.dataset.level}`); // 새로고침해도 고른 수준이 그대로 열린다
  start();
}

for (const btn of levelButtons) btn.addEventListener("click", () => startLevel(btn));
$("yq-again").addEventListener("click", start);
$("yq-other").addEventListener("click", () => {
  history.replaceState(null, "", location.pathname);
  show("yq-start");
  levelButtons[0]?.focus();
});
$("yq-next").addEventListener("click", () => {
  current += 1;
  if (current < total) showQuestion();
  else showResult();
});

// 메인 페이지 팝업에서 수준을 고르고 오면(?level=middle) 바로 시작한다.
const wanted = new URLSearchParams(location.search).get("level");
const wantedButton = levelButtons.find((btn) => btn.dataset.level === wanted);
if (wantedButton) startLevel(wantedButton);
