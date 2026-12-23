/** 관리자 방의 로그인·저장소 연결. /admin 화면에서만 불러온다. */
import { initializeApp } from "firebase/app";
import {
  GoogleAuthProvider, browserPopupRedirectResolver, connectAuthEmulator, deleteUser, inMemoryPersistence,
  initializeAuth, onAuthStateChanged, signInWithPopup, signOut,
} from "firebase/auth";
import { collection, connectFirestoreEmulator, deleteDoc, doc, documentId, getDoc, getDocs, getFirestore, limit, orderBy, query, serverTimestamp, setDoc, where, writeBatch, type Timestamp } from "firebase/firestore/lite";
import type { Post } from "../suggestions";
import { firebase } from "../../data/participants";
import { GOATCOUNTER_API } from "./stats";

const app = initializeApp({ ...firebase, authDomain: `${firebase.projectId}.firebaseapp.com` });
// 로그인 정보를 브라우저 저장소에 남기지 않는다. 다른 화면의 외부 스크립트가 읽지 못하고, 새로 고치거나 창을 닫으면 로그아웃된다.
const auth = initializeAuth(app, { persistence: inMemoryPersistence, popupRedirectResolver: browserPopupRedirectResolver });
const db = getFirestore(app);

// 개발 서버에서만 에뮬레이터에 연결한다. 빌드 결과에는 들어가지 않는다.
if (import.meta.env.DEV && new URLSearchParams(location.search).has("emulator")) {
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
}

export const watchUser = (fn: (email: string | null) => void) => onAuthStateChanged(auth, (u) => fn(u ? u.email ?? "" : null));
export const login = () => {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  return signInWithPopup(auth, provider);
};
export const logout = () => signOut(auth);
/** 관리자가 아닌 사람의 이메일·이름이 계정 목록에 남지 않게 지운다. 권한 없음이 확실할 때만 지운다. */
export async function leave(error: unknown) {
  const user = auth.currentUser;
  if (user && (error as { code?: string } | null)?.code === "permission-denied") await deleteUser(user).catch(() => {});
  await signOut(auth);
}

async function read(id: "proposal" | "stats", field: string): Promise<string> {
  const value = (await getDoc(doc(db, "adminRoom", id))).get(field);
  return typeof value === "string" ? value : "";
}
export const loadProposal = () => read("proposal", "body");
export const loadToken = () => read("stats", "token");
const stamp = () => ({ updatedAt: serverTimestamp(), updatedBy: auth.currentUser?.email ?? "" });
export const saveProposal = (body: string) => setDoc(doc(db, "adminRoom", "proposal"), { body, ...stamp() });
export const saveToken = (token: string) => setDoc(doc(db, "adminRoom", "stats"), { token, ...stamp() });

/** 제안 글과 그 글에 맡긴 이름, 반영 소식. approved면 명예의 전당에 올라 있다. reply가 null이면 소식을 못 읽은 것이다. */
export interface AdminPost extends Post { name: string; approved: boolean; at: Timestamp | undefined; reply: string | null }

/** 새 글부터 100개. 이름과 명예의 전당도 글과 같은 시각을 가지므로 같은 순서로 100개를 읽으면 된다. */
export async function loadSuggestions(): Promise<AdminPost[]> {
  const latest = (name: string) => getDocs(query(collection(db, name), orderBy("createdAt", "desc"), limit(100)));
  const [posts, pending, honor] = await Promise.all(["suggestions", "suggestionNames", "honor"].map(latest));
  // 소식을 못 읽어도 글은 보고 지울 수 있어야 한다. 그때는 덮어쓰지 않게 소식 칸을 닫는다(null).
  const replies = await repliesFor(posts.docs.map((d) => d.id)).catch(() => null);
  const names = new Map(pending.docs.map((d) => [d.id, String(d.get("name") ?? "")]));
  const approved = new Map(honor.docs.map((d) => [d.id, String(d.get("name") ?? "")]));
  return posts.docs.map((d) => ({
    id: d.id,
    topic: String(d.get("topic") ?? ""),
    body: String(d.get("body") ?? ""),
    nickname: String(d.get("nickname") ?? ""),
    createdAt: d.get("createdAt")?.toDate().toISOString() ?? "",
    at: d.get("createdAt"),
    name: approved.get(d.id) ?? names.get(d.id) ?? "",
    approved: approved.has(d.id),
    reply: replies ? replies.get(d.id) ?? "" : null,
  }));
}
export const approveName = (p: AdminPost) =>
  setDoc(doc(db, "honor", p.id), { name: p.name, createdAt: p.at, approvedAt: serverTimestamp() });
function remove(id: string, names: string[]) {
  const batch = writeBatch(db);
  names.forEach((name) => batch.delete(doc(db, name, id)));
  return batch.commit();
}
/** 이름만 지운다(글은 남는다). */
export const removeName = (id: string) => remove(id, ["suggestionNames", "honor"]);
/** 글을 지우면 맡긴 이름, 명예의 전당의 이름, 반영 소식도 함께 지운다. */
export const removeSuggestion = (id: string) => remove(id, ["suggestions", "suggestionNames", "honor", "replies"]);
async function repliesFor(ids: string[]) {
  const found = new Map<string, string>();
  for (let i = 0; i < ids.length; i += 30) {
    const part = await getDocs(query(collection(db, "replies"), where(documentId(), "in", ids.slice(i, i + 30)), limit(30)));
    part.docs.forEach((d) => found.set(d.id, String(d.get("body") ?? "")));
  }
  return found;
}
/** 반영 소식: 새로 달거나 고쳐 쓴다. */
export const saveReply = (id: string, body: string) => setDoc(doc(db, "replies", id), { body, updatedAt: serverTimestamp() });
export const removeReply = (id: string) => deleteDoc(doc(db, "replies", id));

export class StatsError extends Error {
  constructor(readonly status: number) { super(`GoatCounter ${status}`); }
}

export async function goatcounter(token: string, path: string, params: Record<string, string>): Promise<unknown> {
  const res = await fetch(`${GOATCOUNTER_API}/${path}?${new URLSearchParams(params)}`, {
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    referrerPolicy: "no-referrer",
    cache: "no-store",
    signal: AbortSignal.timeout(15_000), // 응답이 멈춰도 다음 요청이 막히지 않게 한다
  }).catch(() => { throw new StatsError(0); }); // 0: 응답을 받지 못함(차단 프로그램·인터넷 끊김·시간 초과)
  if (!res.ok) throw new StatsError(res.status);
  return res.json().catch(() => { throw new StatsError(0); });
}

/** 로그인·저장 오류를 관리자가 알아볼 수 있는 말로 바꾼다. */
export function explain(error: unknown): string {
  const code = (error as { code?: string } | null)?.code ?? "";
  if (/configuration-not-found|operation-not-allowed/.test(code)) return "Firebase 콘솔에서 구글 로그인이 아직 켜져 있지 않습니다.";
  if (/unauthorized-domain/.test(code)) return "Firebase 콘솔의 승인된 도메인에 이 사이트 주소가 없습니다.";
  if (/popup-blocked/.test(code)) return "브라우저가 로그인 창을 막았습니다. 팝업을 허용하면 로그인할 수 있습니다.";
  if (/popup-closed|cancelled-popup/.test(code)) return "로그인 창이 닫혔습니다.";
  if (/permission-denied/.test(code)) return "이 계정에는 관리자 권한이 없습니다.";
  if (error instanceof StatsError && (error.status === 401 || error.status === 403)) return "통계 토큰이 맞지 않거나 통계 읽기 권한이 없습니다.";
  if (error instanceof StatsError && error.status === 0) return "GoatCounter에 연결하지 못했습니다. 광고·추적 차단 기능이 막았을 수 있습니다. 이 사이트에서 차단 기능을 끄고 「새로 고침」을 누르면 다시 불러올 수 있습니다.";
  if (error instanceof StatsError && error.status === 429) return "GoatCounter 요청 한도를 넘었습니다. 잠시 뒤 「새로 고침」을 누르면 다시 불러올 수 있습니다.";
  if (error instanceof StatsError) return `GoatCounter가 오류를 보냈습니다(${error.status}). 잠시 뒤 다시 시도할 수 있습니다.`;
  return "연결하지 못했습니다. 잠시 뒤 다시 시도할 수 있습니다.";
}
