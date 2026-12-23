/** 관리자 방의 제안 글 목록과 지우기. 남이 쓴 글은 textContent로만 넣는다. */
import { limits, topics } from "../../data/suggestions";
import { replyProblem } from "../suggestions";
import * as backend from "./backend";

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
/** 로그아웃 뒤 늦게 도착한 응답이 화면을 다시 채우지 않게 한다. */
let session = 0;

export function clearSuggestions() {
  session++;
  $("suggest-list").replaceChildren();
  $("suggest-status").textContent = "";
}

function button(label: string, act: () => void) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "btn";
  b.textContent = label;
  b.addEventListener("click", act);
  return b;
}

/** 저장소를 바꾸는 동안 단추를 잠그고, 끝나면 알린다. */
function run(b: HTMLButtonElement, work: Promise<unknown>, done: () => void, message: string) {
  b.disabled = true;
  work.then(
    () => { done(); $("suggest-status").textContent = message; },
    (e) => { b.disabled = false; $("suggest-status").textContent = backend.explain(e); },
  );
}

/** 반영 소식 칸. 올리면 제안 화면의 그 글 아래에 모두에게 보인다. */
function replyForm(p: backend.AdminPost) {
  const box = document.createElement("div");
  box.className = "post-reply";
  if (p.reply === null) {
    box.textContent = "반영 소식을 읽지 못했습니다. 잠시 뒤 「새로 고침」을 눌러 주세요.";
    return box;
  }
  const label = document.createElement("label");
  label.textContent = "반영 소식 (모두에게 보여요. 이름·연락처는 쓰지 마세요)";
  const input = document.createElement("textarea");
  input.rows = 2;
  input.maxLength = limits.replyMax;
  input.value = p.reply;
  input.placeholder = "예: 글씨를 키웠습니다.";
  label.append(input);
  const say = (text: string) => { $("suggest-status").textContent = text; note.textContent = text; };
  const note = document.createElement("span");
  note.className = "note";
  note.setAttribute("role", "status");
  const save = button("", () => {
    const body = input.value.trim().replace(/\n{4,}/g, "\n\n\n");
    const bad = replyProblem(body);
    if (bad) { say(bad); return; }
    save.disabled = true;
    backend.saveReply(p.id, body).then(
      () => { p.reply = body; input.value = body; show(); say("반영 소식을 올렸습니다."); },
      (e) => say((e as { code?: string }).code === "permission-denied" ? "올리지 못했습니다. 글이 이미 지워졌을 수 있습니다. 「새로 고침」을 눌러 주세요." : backend.explain(e)),
    ).finally(() => { save.disabled = false; });
  });
  const drop = button("소식 지우기", () => {
    if (!confirm("이 반영 소식을 지울까요? 제안 글은 남습니다.")) return;
    drop.disabled = true;
    backend.removeReply(p.id).then(
      () => { p.reply = ""; input.value = ""; show(); say("반영 소식을 지웠습니다."); },
      (e) => say(backend.explain(e)),
    ).finally(() => { drop.disabled = false; });
  });
  const show = () => { save.textContent = p.reply ? "소식 고치기" : "반영 소식 올리기"; drop.hidden = !p.reply; };
  show();
  box.append(label, save, drop, note);
  return box;
}

function item(p: backend.AdminPost) {
  const li = document.createElement("li");
  const head = document.createElement("p");
  const topic = topics.find((t) => t.id === p.topic)?.label ?? "그 밖";
  const when = p.createdAt ? new Date(p.createdAt).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" }) : "";
  head.className = "post-meta";
  head.textContent = `${topic} · ${p.nickname || "이름 없음"} · ${when}`;
  const text = document.createElement("p");
  text.className = "post-text";
  text.textContent = p.body;
  li.append(head, text);

  if (p.name) {
    const row = document.createElement("p");
    row.className = "post-name";
    const label = document.createElement("strong");
    const drop = button(p.approved ? "이름 내리기" : "이름 지우기", () => {
      if (!confirm(`'${p.name}' 이름을 지울까요? 글은 남고, 이름은 되돌릴 수 없습니다.`)) return;
      run(drop, backend.removeName(p.id), () => row.remove(), "이름을 지웠습니다.");
    });
    const show = () => { label.textContent = p.approved ? `명예의 전당: ${p.name}` : `승인 기다리는 이름: ${p.name}`; };
    show();
    row.append(label);
    if (!p.approved) {
      const ok = button("이름 승인", () => run(ok, backend.approveName(p), () => {
        p.approved = true;
        show();
        ok.remove();
        drop.textContent = "이름 내리기";
      }, "명예의 전당에 올렸습니다."));
      row.append(ok);
    }
    row.append(drop);
    li.append(row);
  }

  li.append(replyForm(p));

  const del = button("글 지우기", () => {
    if (!confirm(`이 글을 지울까요? 맡긴 이름과 반영 소식도 함께 지워지고, 되돌릴 수 없습니다.\n\n${p.body.slice(0, 80)}`)) return;
    run(del, backend.removeSuggestion(p.id), () => li.remove(), "지웠습니다.");
  });
  li.append(del);
  return li;
}

export async function showSuggestions() {
  const mine = ++session;
  const status = $("suggest-status");
  status.textContent = "불러오는 중입니다…";
  try {
    const posts = await backend.loadSuggestions();
    if (mine !== session) return;
    $("suggest-list").replaceChildren(...posts.map(item));
    const waiting = posts.filter((p) => p.name && !p.approved).length;
    status.textContent = posts.length ? `최근 ${posts.length}개 · 승인 기다리는 이름 ${waiting}개` : "아직 제안이 없습니다.";
  } catch (e) {
    if (mine !== session) return;
    status.textContent = backend.explain(e);
  }
}

$("suggest-refresh").addEventListener("click", () => void showSuggestions());
