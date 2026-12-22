/** 방문자 화면에서 저장소(Firestore REST)를 부른다. 앱 확인(App Check)을 켜면 그 표를 함께 보낸다. */
export interface RestConfig {
  projectId: string;
  apiKey: string;
  appCheck: { appId: string; siteKey: string };
}

/** 개발 서버 주소에 ?emulator를 붙이면 내 컴퓨터의 연습용 저장소를 쓴다. 빌드 결과에는 들어가지 않는다. */
export const emulated = () => !!import.meta.env.DEV && new URLSearchParams(location.search).has("emulator");

export function firestoreRest(cfg: RestConfig) {
  const host = emulated() ? "http://127.0.0.1:8080" : "https://firestore.googleapis.com";
  const base = `${host}/v1/projects/${cfg.projectId}/databases/(default)/documents`;
  const key = `?key=${cfg.apiKey}`;
  let guard: { token: string; until: number } | null = null;
  let loading: Promise<void> | null = null;

  const load = () => (loading ||= new Promise<void>((ok, fail) => {
    const el = document.createElement("script");
    el.src = `https://www.google.com/recaptcha/api.js?render=${cfg.appCheck.siteKey}`;
    el.onload = () => ok();
    el.onerror = () => fail(new Error("recaptcha"));
    document.head.appendChild(el);
  }));

  async function guardToken(): Promise<string | null> {
    if (!cfg.appCheck.siteKey || emulated()) return null;
    if (guard && guard.until > Date.now()) return guard.token;
    try {
      await load();
      const g = (window as any).grecaptcha;
      await new Promise<void>((ok) => g.ready(() => ok()));
      const rc = await g.execute(cfg.appCheck.siteKey, { action: "firestore" });
      const r = await fetch(`https://firebaseappcheck.googleapis.com/v1/projects/${cfg.projectId}/apps/${cfg.appCheck.appId}:exchangeRecaptchaV3Token${key}`, {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ recaptcha_v3_token: rc }),
      });
      if (!r.ok) return null;
      const j = (await r.json()) as { token: string; ttl: string };
      guard = { token: j.token, until: Date.now() + Math.max(60, parseInt(j.ttl, 10) - 60) * 1000 };
      return j.token;
    } catch { return null; }
  }

  return async function post(path: string, body: unknown) {
    const headers: Record<string, string> = { "content-type": "application/json" };
    const t = await guardToken();
    if (t) headers["X-Firebase-AppCheck"] = t;
    return fetch(`${base}${path}${key}`, { method: "POST", headers, body: JSON.stringify(body) });
  };
}
