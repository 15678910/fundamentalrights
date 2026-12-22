import { readdirSync, readFileSync } from "node:fs";
import { describe, it, expect, beforeAll, beforeEach, afterEach, vi } from "vitest";

// 브라우저용 스크립트(public/scripts/read-aloud.js)를 그대로 불러와 시험한다.
let R: any;
beforeAll(async () => {
  // @ts-ignore 타입 정보가 없는 브라우저용 스크립트
  await import("../public/scripts/read-aloud.js");
  R = (globalThis as any).ReadAloud;
});

describe("소리 내어 읽기 좋게 글 다듬기", () => {
  it("가운뎃점은 쉼으로 바꾼다", () => {
    expect(R.toSpeech("제10조 · 인간의 존엄")).toBe("제10조, 인간의 존엄");
    expect(R.toSpeech("압수·수색")).toBe("압수, 수색");
  });
  it("이모지는 뺀다", () => {
    expect(R.toSpeech("📜 헌법 원문 🛡️")).toBe("헌법 원문");
  });
  it("숫자는 이모지로 잘못 알고 빼지 않는다", () => {
    expect(R.toSpeech("제21조 제2항")).toBe("제21조 제2항");
  });
  it("괄호 안의 글도 읽고, 뒤에 붙은 조사는 떼지 않는다", () => {
    expect(R.toSpeech("다른 증거(보강증거)가 있어야")).toBe("다른 증거, 보강증거가 있어야");
    expect(R.toSpeech("헌법 원문 (제10조)")).toBe("헌법 원문, 제10조");
    expect(R.toSpeech("직업 수행의 자유(어떻게 일할지), 그리고")).toBe("직업 수행의 자유, 어떻게 일할지, 그리고");
    expect(R.toSpeech("안 됩니다(일사부재리).")).toBe("안 됩니다, 일사부재리.");
  });
  it("따옴표는 빼고, 동그라미 숫자는 항으로 읽는다", () => {
    expect(R.toSpeech("인권을 '확인'하고 ‘보장’할")).toBe("인권을 확인하고 보장할");
    expect(R.toSpeech("① 모든 국민은")).toBe("제1항, 모든 국민은");
  });
  it("빈 글은 빈 글이다", () => {
    expect(R.toSpeech(" 📜 \n ")).toBe("");
  });
});

describe("문장 나누기", () => {
  it("마침표·물음표·느낌표 뒤에서 나눈다", () => {
    expect(R.splitText("소중해요. 그럴까요? 맞아요!", 100)).toEqual(["소중해요.", "그럴까요?", "맞아요!"]);
  });
  it("소수점에서는 나누지 않는다", () => {
    expect(R.splitText("약 1.5배예요.", 100)).toEqual(["약 1.5배예요."]);
  });
  it("긴 문장은 쉼표에서, 쉼표가 없으면 빈칸에서 나눈다", () => {
    expect(R.splitText("가나다라 마바사, 아자차카 타파하.", 12)).toEqual(["가나다라 마바사,", "아자차카 타파하."]);
    expect(R.splitText("가나다라 마바사 아자차카", 10)).toEqual(["가나다라 마바사", "아자차카"]);
  });
  it("빈칸 없이 긴 글도 끝없이 돌지 않는다", () => {
    expect(R.splitText("가".repeat(25), 10).join("")).toBe("가".repeat(25));
  });
  it("실제 권리 글 30개를 나눠도 글자가 빠지지 않고, 길이 제한을 지킨다", () => {
    const dir = "src/content/rights";
    const files = readdirSync(dir).filter((f) => f.endsWith(".md"));
    expect(files.length).toBe(30);
    const bare = (s: string) => s.replace(/\s/g, "");
    for (const f of files) {
      const paras = readFileSync(`${dir}/${f}`, "utf8").split(/^---$/m)[2].split(/\n+/).filter((p) => p && !p.startsWith("#"));
      for (const p of paras) {
        const speech = R.toSpeech(p);
        expect(speech).not.toMatch(/[·()'"‘’“”]|,\s*,|\s[,.]/);
        for (const limit of [60, 100]) {
          const parts: string[] = R.splitText(speech, limit);
          expect(bare(parts.join(""))).toBe(bare(speech));
          expect(Math.max(...parts.map((x) => x.length))).toBeLessThanOrEqual(limit);
        }
      }
    }
  });
});

describe("목소리 고르기", () => {
  const v = (lang: string, localService: boolean, name = lang) => ({ lang, localService, name });
  it("기기에 있는 한국어 목소리를 먼저 고른다", () => {
    const local = v("ko-KR", true);
    expect(R.pickVoice([v("en-US", true), v("ko-KR", false), local])).toBe(local);
  });
  it("ko_KR처럼 적힌 목소리도 알아본다", () => {
    expect(R.pickVoice([v("ko_KR", true)])?.lang).toBe("ko_KR");
  });
  it("온라인 목소리만 있으면 그것을 고르고, 한국어가 없으면 없다고 한다", () => {
    expect(R.pickVoice([v("ko-KR", false)])?.localService).toBe(false);
    expect(R.pickVoice([v("en-US", true), v("kok-IN", true)])).toBeNull();
    expect(R.pickVoice([])).toBeNull();
  });
});

describe("읽기 동작", () => {
  // 실제 브라우저처럼 cancel() 때 읽던 문장의 error/end가 '나중에' 온다.
  class FakeSynth {
    spoken: any[] = [];
    current: any = null;
    speaking = false;
    pending = false;
    late: Array<() => void> = [];
    speak(u: any) { this.spoken.push(u); this.current = u; this.speaking = true; u.onstart?.(); }
    cancel() {
      const u = this.current;
      this.current = null;
      this.speaking = false;
      if (u) this.late.push(() => { u.onerror?.({ error: "canceled" }); u.onend?.(); });
    }
    resume() {}
    finish() { const u = this.current; this.current = null; this.speaking = false; u.onend?.(); }
    flushLate() { this.late.splice(0).forEach((f) => f()); }
    texts() { return this.spoken.map((u) => u.text); }
  }
  let synth: FakeSynth;
  let states: string[];
  let items: any[];
  let problems: string[];
  let reader: any;
  beforeEach(() => {
    vi.useFakeTimers();
    synth = new FakeSynth();
    states = [];
    items = [];
    problems = [];
    reader = R.createReader({
      synth,
      makeUtterance: (text: string) => ({ text }),
      onState: (s: string) => states.push(s),
      onItem: (i: any) => items.push(i?.id ?? null),
      onProblem: (c: string) => problems.push(c),
    });
  });
  afterEach(() => { vi.useRealTimers(); });
  const queue = [{ text: "하나.", id: "a" }, { text: "둘.", id: "a" }, { text: "셋.", id: "b" }];
  const voice = { lang: "ko-KR", localService: true };

  it("차례로 끝까지 읽고 멈춘다", () => {
    reader.start(queue, voice, 1);
    synth.finish(); synth.finish(); synth.finish();
    expect(synth.texts()).toEqual(["하나.", "둘.", "셋."]);
    expect(reader.state()).toBe("idle");
    expect(items.at(-1)).toBeNull();
  });
  it("멈춘 뒤 늦게 온 end/error가 다음 문장을 시작시키지 않는다", () => {
    reader.start(queue, voice, 1);
    synth.finish();
    reader.pause();
    synth.flushLate();
    vi.runAllTimers();
    expect(synth.texts()).toEqual(["하나.", "둘."]);
    expect(reader.state()).toBe("paused");
    expect(problems).toEqual([]);
  });
  it("이어 듣기는 멈춘 문장부터 다시 읽는다", () => {
    reader.start(queue, voice, 1);
    synth.finish();
    reader.pause();
    reader.resume();
    synth.flushLate();
    vi.advanceTimersByTime(200);
    expect(synth.texts()).toEqual(["하나.", "둘.", "둘."]);
    synth.finish();
    expect(synth.texts().at(-1)).toBe("셋.");
  });
  it("그만 듣기 뒤에는 아무것도 읽지 않는다", () => {
    reader.start(queue, voice, 1);
    reader.stop();
    synth.flushLate();
    vi.runAllTimers();
    expect(synth.texts()).toEqual(["하나."]);
    expect(reader.state()).toBe("idle");
  });
  it("읽는 중 속도를 바꾸면 지금 문장부터 새 속도로 읽는다", () => {
    reader.start(queue, voice, 1);
    reader.setRate(0.7);
    synth.flushLate();
    vi.advanceTimersByTime(200);
    expect(synth.texts()).toEqual(["하나.", "하나."]);
    expect(synth.spoken[1].rate).toBe(0.7);
    expect(reader.state()).toBe("playing");
  });
  it("속도를 바꾸자마자 그만 들으면 다시 시작되지 않는다", () => {
    reader.start(queue, voice, 1);
    reader.setRate(0.7);
    reader.stop();
    vi.runAllTimers();
    expect(synth.texts()).toEqual(["하나."]);
  });
  it("이미 고른 속도를 다시 눌러도 문장을 처음부터 되풀이하지 않는다", () => {
    reader.start(queue, voice, 1);
    reader.setRate(1);
    vi.advanceTimersByTime(200);
    expect(synth.texts()).toEqual(["하나."]);
  });
  it("멈춘 뒤 조금 지나 이어 들으면 누른 순간 바로 읽는다(아이폰)", () => {
    reader.start(queue, voice, 1);
    reader.pause();
    vi.advanceTimersByTime(500);
    reader.resume();
    expect(synth.texts()).toEqual(["하나.", "하나."]);
  });
  it("멈춘 동안 속도를 바꿔도 소리가 저절로 나지 않는다", () => {
    reader.start(queue, voice, 1);
    reader.pause();
    reader.setRate(1.3);
    vi.runAllTimers();
    expect(synth.texts()).toEqual(["하나."]);
    reader.resume();
    vi.advanceTimersByTime(200);
    expect(synth.spoken[1].rate).toBe(1.3);
  });
  it("소리에 문제가 생기면 멈추고 알린 뒤, 그 문장부터 이어 들을 수 있다", () => {
    reader.start(queue, voice, 1);
    synth.finish();
    synth.speaking = false;
    synth.current.onerror({ error: "network" });
    expect(reader.state()).toBe("paused");
    expect(problems).toEqual(["network"]);
    reader.resume();
    vi.advanceTimersByTime(200);
    expect(synth.texts().at(-1)).toBe("둘.");
  });
  it("소리 없이 곧바로 끝나 버리는 브라우저에서는 다 읽은 척하지 않고 알린다", () => {
    synth.speak = function (u: any) { this.spoken.push(u); u.onend(); };
    reader.start(queue, voice, 1);
    expect(synth.texts()).toEqual(["하나."]);
    expect(reader.state()).toBe("paused");
    expect(problems).toEqual(["no-start"]);
  });
  it("소리가 끝내 시작되지 않으면 멈추고 알린다", () => {
    synth.speak = function (u: any) { this.spoken.push(u); };
    reader.start(queue, voice, 1);
    vi.advanceTimersByTime(6000);
    expect(reader.state()).toBe("paused");
    expect(problems).toEqual(["no-start"]);
  });
});
