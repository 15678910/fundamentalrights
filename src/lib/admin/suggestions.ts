/** 관리자 방의 제안 글 목록과 지우기. 남이 쓴 글은 textContent로만 넣는다. */
import { topics } from "../../data/suggestions";
import type { Post } from "../suggestions";
import * as backend from "./backend";

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
/** 로그아웃 뒤 늦게 도착한 응답이 화면을 다시 채우지 않게 한다. */
let session = 0;

export function clearSuggestions() {
  session++;
  $("suggest-list").replaceChildren();
  $("suggest-status").textContent = "";
}

function item(p: Post) {
  const li = document.createElement("li");
  const head = document.createElement("p");
  const topic = topics.find((t) => t.id === p.topic)?.label ?? "그 밖";
  const when = p.createdAt ? new Date(p.createdAt).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" }) : "";
  head.className = "post-meta";
  head.textContent = `${topic} · ${p.nickname || "이름 없음"} · ${when}`;
  const text = document.createElement("p");
  text.className = "post-text";
  text.textContent = p.body;
  const del = document.createElement("button");
  del.type = "button";
  del.className = "btn";
  del.textContent = "지우기";
  del.addEventListener("click", () => {
    if (!confirm(`이 글을 지울까요? 되돌릴 수 없습니다.\n\n${p.body.slice(0, 80)}`)) return;
    del.disabled = true;
    backend.removeSuggestion(p.id).then(
      () => { li.remove(); $("suggest-status").textContent = "지웠습니다."; },
      (e) => { del.disabled = false; $("suggest-status").textContent = backend.explain(e); },
    );
  });
  li.append(head, text, del);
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
    status.textContent = posts.length ? `최근 ${posts.length}개` : "아직 제안이 없습니다.";
  } catch (e) {
    if (mine !== session) return;
    status.textContent = backend.explain(e);
  }
}

$("suggest-refresh").addEventListener("click", () => void showSuggestions());
