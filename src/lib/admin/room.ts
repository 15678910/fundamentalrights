/** 관리자 방 화면 동작. 외부에서 온 글자(화면 제목·유입 주소·제안서)는 모두 textContent로만 넣는다. */
import * as backend from "./backend";
import { parseMarkdown, parseSpans } from "./markdown";
import { isSelfExcluded, setSelfExcluded } from "./self";
import { clearSuggestions, showSuggestions } from "./suggestions";
import { axisMax, parseDaily, parsePages, pacer, parseRefs, parseTotal, rangeEnd, rangeStart, type DayCount, type NamedCount } from "./stats";

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const el = (tag: string, className = "", text = "") => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
};
const fmt = (n: number) => n.toLocaleString("ko-KR");
const dayLabel = (d: string) => `${Number(d.slice(5, 7))}월 ${Number(d.slice(8, 10))}일`;

let proposal = "";
/** 로그아웃 뒤 늦게 도착한 응답이 화면을 다시 채우지 않게 한다. */
let session = 0;

function clearRoom() {
  proposal = "";
  $("room").hidden = true;
  for (const id of ["proposal-view", "chart", "chart-rows", "pages", "refs", "who"]) $(id).replaceChildren();
  for (const id of ["n-today", "n-week", "n-month"]) $(id).textContent = "–";
  $<HTMLTextAreaElement>("proposal-text").value = "";
  $<HTMLInputElement>("token").value = "";
  $("editor").hidden = true;
  $("stats-body").hidden = true;
  clearSuggestions();
}

function renderInline(parent: HTMLElement, text: string) {
  for (const s of parseSpans(text)) parent.append(s.bold ? el("strong", "", s.text) : s.text);
  return parent;
}

function renderProposal() {
  const view = $("proposal-view");
  view.replaceChildren();
  $("proposal-empty").hidden = proposal.trim() !== "";
  $<HTMLButtonElement>("print").disabled = proposal.trim() === "";
  for (const b of parseMarkdown(proposal)) {
    if (b.type === "heading") view.append(renderInline(el(`h${b.level + 1}`), b.text));
    else if (b.type === "paragraph") view.append(renderInline(el("p"), b.text));
    else if (b.type === "quote") view.append(renderInline(el("blockquote"), b.text));
    else if (b.type === "list") {
      const list = el(b.ordered ? "ol" : "ul");
      for (const item of b.items) list.append(renderInline(el("li"), item));
      view.append(list);
    } else {
      const table = el("table");
      const row = (values: string[], tag: string) => {
        const tr = el("tr");
        for (const v of values) tr.append(renderInline(el(tag), v));
        return tr;
      };
      const head = el("thead");
      head.append(row(b.head, "th"));
      const body = el("tbody");
      for (const r of b.rows) body.append(row(r, "td"));
      table.append(head, body);
      const wrap = el("div", "scroll");
      wrap.append(table);
      view.append(wrap);
    }
  }
}

function renderChart(days: DayCount[]) {
  const chart = $("chart");
  const top = axisMax(Math.max(0, ...days.map((d) => d.count)));
  const axis = el("div", "axis");
  for (const v of [top, top / 2, 0]) axis.append(el("span", "", fmt(v)));
  const plot = el("div", "plot");
  const tip = el("div", "tip");
  tip.hidden = true;
  days.forEach((d, i) => {
    const slot = el("div", "slot");
    const bar = el("div", "bar");
    bar.style.height = `${(d.count / top) * 100}%`;
    slot.append(bar);
    slot.addEventListener("pointerenter", () => {
      tip.textContent = `${dayLabel(d.day)} · ${fmt(d.count)}회`;
      tip.style.left = `${Math.min(88, Math.max(12, ((i + 0.5) / days.length) * 100))}%`;
      tip.hidden = false;
    });
    slot.addEventListener("pointerleave", () => { tip.hidden = true; });
    plot.append(slot);
  });
  plot.append(tip);
  const ends = el("div", "ends");
  if (days.length) ends.append(el("span", "", dayLabel(days[0].day)), el("span", "", dayLabel(days[days.length - 1].day)));
  chart.replaceChildren(axis, plot, ends);
  $("chart-rows").replaceChildren(...[...days].reverse().map((d) => {
    const tr = el("tr");
    tr.append(el("td", "", dayLabel(d.day)), el("td", "num", fmt(d.count)));
    return tr;
  }));
}

function renderList(id: string, rows: NamedCount[]) {
  $(id).replaceChildren(...(rows.length ? rows.slice(0, 10).map((r) => {
    const li = el("li");
    const name = el("span", "name", r.name);
    if (r.detail && r.detail !== r.name) name.append(el("small", "", r.detail));
    li.append(name, el("span", "num", fmt(r.count)));
    return li;
  }) : [el("li", "", "아직 기록이 없습니다.")]));
}

const SELF_BLOCKED = "브라우저가 저장 기능을 막아 두어 이 설정을 쓸 수 없습니다.";

/** 관리자 본인 방문을 세는지 보여 준다. 설정은 이 브라우저에만 남는다. */
function renderSelf() {
  const status = $("self-status");
  const button = $("self-toggle");
  try {
    const off = isSelfExcluded(localStorage);
    status.textContent = off
      ? "이 브라우저의 방문은 세지 않습니다. 이미 센 방문은 그대로 남습니다."
      : "이 브라우저의 방문도 방문 수에 들어갈 수 있습니다.";
    button.textContent = off ? "이 브라우저의 방문 다시 세기" : "이 브라우저의 방문 세지 않기";
  } catch {
    status.textContent = SELF_BLOCKED;
  }
}

const paced = pacer(700, 1500);

async function loadStats() {
  const mine = session;
  const status = $("stats-status");
  status.textContent = "불러오는 중입니다…";
  try {
    const token = await backend.loadToken();
    if (mine !== session) return;
    $<HTMLDetailsElement>("token-box").open = !token;
    if (!token) {
      status.textContent = "통계 토큰을 저장하면 방문 수가 여기에 나타납니다.";
      return;
    }
    const now = new Date();
    const end = rangeEnd(now);
    const ask = (path: string, days: number, more: Record<string, string> = {}) => paced(async () => {
      if (mine !== session) throw new Error("로그아웃됨"); // 로그아웃 뒤에는 토큰을 더 보내지 않는다
      return backend.goatcounter(token, path, { start: rangeStart(now, days), end, ...more });
    });
    const month = await ask("stats/total", 30);
    const week = await ask("stats/total", 7);
    const today = await ask("stats/total", 1);
    const pages = await ask("stats/hits", 30, { limit: "20", daily: "true" });
    const refs = await ask("stats/toprefs", 30, { limit: "10" });
    if (mine !== session) return;
    const show = (id: string, n: number | null) => { $(id).textContent = n === null ? "확인 불가" : fmt(n); };
    show("n-today", parseTotal(today));
    show("n-week", parseTotal(week));
    show("n-month", parseTotal(month));
    renderChart(parseDaily(month));
    renderList("pages", parsePages(pages));
    renderList("refs", parseRefs(refs));
    $("stats-body").hidden = false;
    status.textContent = `${now.toLocaleString("ko-KR", { timeZone: "Asia/Seoul" })} 기준 (한국 시간)`;
  } catch (e) {
    if (mine !== session) return;
    $("stats-body").hidden = true;
    status.textContent = backend.explain(e);
  }
}

async function enter(email: string) {
  const mine = ++session;
  $("login-status").textContent = "권한을 확인하는 중입니다…";
  try {
    const body = await backend.loadProposal();
    if (mine !== session) return;
    proposal = body;
  } catch (e) {
    if (mine !== session) return;
    const message = backend.explain(e);
    await backend.leave(e);
    $("login-status").textContent = message;
    return;
  }
  $("login").hidden = true;
  $("login-status").textContent = "";
  $("room").hidden = false;
  $("who").textContent = email;
  renderProposal();
  renderSelf();
  void loadStats();
  void showSuggestions();
}

/** 단추를 잠그고 실행한 뒤 결과를 알린다. */
async function run(button: string, status: string, work: () => Promise<unknown>, done: string) {
  const b = $<HTMLButtonElement>(button);
  b.disabled = true;
  try {
    await work();
    $(status).textContent = done;
  } catch (e) {
    $(status).textContent = backend.explain(e);
  } finally {
    b.disabled = false;
  }
}

$("login-btn").addEventListener("click", () => void run("login-btn", "login-status", backend.login, ""));
$("logout-btn").addEventListener("click", () => void backend.logout());
$("refresh").addEventListener("click", () => {
  const b = $<HTMLButtonElement>("refresh");
  b.disabled = true;
  void loadStats().finally(() => { b.disabled = false; });
});
$("print").addEventListener("click", () => window.print());
$("self-toggle").addEventListener("click", () => {
  try {
    setSelfExcluded(localStorage, !isSelfExcluded(localStorage));
    renderSelf();
  } catch {
    $("self-status").textContent = SELF_BLOCKED;
  }
});
$("edit").addEventListener("click", () => {
  $<HTMLTextAreaElement>("proposal-text").value = proposal;
  $("editor").hidden = false;
  $("proposal-text").focus();
});
$("cancel").addEventListener("click", () => { $("editor").hidden = true; });
$("editor").addEventListener("submit", (e) => {
  e.preventDefault();
  const mine = session;
  const body = $<HTMLTextAreaElement>("proposal-text").value;
  void run("save", "proposal-status", async () => {
    await backend.saveProposal(body);
    if (mine !== session) return;
    proposal = body;
    renderProposal();
    $("editor").hidden = true;
  }, "저장했습니다.");
});
$("token-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const input = $<HTMLInputElement>("token");
  const value = input.value.trim();
  if (!value) return;
  void run("token-save", "token-status", async () => {
    await backend.saveToken(value);
    input.value = "";
    void loadStats();
  }, "저장했습니다.");
});

clearRoom();
if (window.top !== window.self) {
  // 다른 사이트가 이 화면을 액자처럼 끼워 넣고 누르게 하는 것을 막는다.
  $<HTMLButtonElement>("login-btn").disabled = true;
  $("login-status").textContent = "다른 사이트 안에서는 로그인할 수 없습니다. 새 창에서 열 수 있습니다.";
} else {
  backend.watchUser((email) => {
    if (email !== null) return void enter(email);
    session++;
    clearRoom();
    $("login").hidden = false;
  });
}
