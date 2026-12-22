/* 소리로 듣기: 권리 페이지의 글을 브라우저에 들어 있는 한국어 목소리로 읽어 준다.
   - 누를 때만 소리가 난다. 외부 음성 서비스나 라이브러리는 쓰지 않는다.
   - 화면에 보이는 글만 읽는다: 제목, 소개, 고른 단계의 본문, (펼쳐 두었다면) 헌법 원문. */
(function (root) {
  "use strict";

  /* ---------- 글 다듬기 ---------- */
  function toSpeech(raw) {
    return String(raw)
      .replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, "")
      .replace(/[\u2460-\u2473]/g, function (c) { return "제" + (c.charCodeAt(0) - 0x245f) + "항, "; })
      .replace(/['"‘’“”「」『』]/g, "")
      .replace(/\s*[·ㆍ‧・]\s*/g, ", ")
      .replace(/\s*\(\s*/g, ", ")
      .replace(/\s*\)(?=[가-힣])/g, "")
      .replace(/\s*\)/g, ", ")
      .replace(/\s*:\s+/g, ", ")
      .replace(/\s+/g, " ")
      .replace(/(\s*,)+/g, ",")
      .replace(/,\s*(?=[.?!])/g, "")
      .replace(/^[\s,]+|[\s,]+$/g, "");
  }

  // 한 번에 길게 읽으면 중간에 끊기는 브라우저가 있어 문장으로, 긴 문장은 쉼표나 빈칸에서 나눈다.
  function splitText(text, limit) {
    var out = [];
    text.replace(/([.?!])\s+/g, "$1\n").split("\n").forEach(function (part) {
      var s = part.trim();
      while (s.length > limit) {
        var head = s.slice(0, limit);
        var at = head.lastIndexOf(", ") + 1;
        if (at < limit / 4) at = s.slice(0, limit + 1).lastIndexOf(" ");
        if (at <= 0) at = limit;
        out.push(s.slice(0, at).trim());
        s = s.slice(at).trim();
      }
      if (s) out.push(s);
    });
    return out;
  }

  // 기기에 들어 있는 한국어 목소리가 먼저다. 없을 때만 온라인 목소리를 고른다.
  function pickVoice(voices) {
    var ko = Array.prototype.filter.call(voices || [], function (v) { return /^(ko|kor)([-_]|$)/i.test(v.lang || ""); });
    return ko.filter(function (v) { return v.localService; })[0] || ko[0] || null;
  }

  /* ---------- 읽기 동작 ----------
     안드로이드에서는 pause()가 잘 안 되므로, 멈춤 = 취소, 이어 듣기 = 그 문장부터 다시 읽기.
     취소한 문장의 end/error는 늦게 올 수 있어, 번호(turn)가 다르면 무시한다. */
  function createReader(opt) {
    var synth = opt.synth;
    var state = "idle";
    var queue = [];
    var index = 0;
    var voice = null;
    var rate = 1;
    var turn = 0;
    var utterance = null; // 읽는 동안 브라우저가 지워 버리지 않게 붙잡아 둔다

    function setState(next) { state = next; opt.onState(next); }
    var silencedAt = 0;
    function silence() { turn += 1; synth.cancel(); silencedAt = Date.now(); }

    function speak() {
      turn += 1;
      var mine = turn;
      var started = false;
      var from = Date.now();
      opt.onItem(queue[index]);
      utterance = opt.makeUtterance(queue[index].text);
      utterance.lang = "ko-KR";
      utterance.voice = voice;
      utterance.rate = rate;
      utterance.onstart = function () { started = true; };
      utterance.onend = function () {
        if (mine !== turn) return;
        // 소리를 못 내는 브라우저는 시작도 없이 바로 끝났다고 알린다. 다 읽은 척하지 않는다.
        if (!started && Date.now() - from < 200) { fail("no-start"); return; }
        index += 1;
        if (index < queue.length) speak(); else stop();
      };
      utterance.onerror = function (e) {
        if (mine === turn) fail((e && e.error) || "unknown");
      };
      synth.resume();
      synth.speak(utterance);
      setTimeout(function () {
        if (mine === turn && !started && !synth.speaking) fail("no-start");
      }, 5000);
    }
    // 취소 직후 바로 읽으라고 하면 그 말을 놓치는 브라우저가 있어 잠깐 기다린다.
    function speakSoon() {
      var mine = turn;
      setTimeout(function () { if (mine === turn) speak(); }, 80);
    }
    function fail(code) { pause(); opt.onProblem(code); }

    function start(items, v, r) {
      if (!items.length) return;
      queue = items; index = 0; voice = v; rate = r;
      setState("playing");
      if (synth.speaking || synth.pending) { silence(); speakSoon(); } else speak();
    }
    function pause() { if (state === "playing") { silence(); setState("paused"); } }
    // 아이폰은 누른 그 순간에 읽으라고 해야 소리를 내므로, 취소한 지 조금 지났으면 바로 읽는다.
    function resume() {
      if (state !== "paused") return;
      setState("playing");
      if (Date.now() - silencedAt < 80) speakSoon(); else speak();
    }
    function stop() {
      if (state === "idle") return;
      silence();
      opt.onItem(null);
      setState("idle");
    }
    function setRate(r) {
      if (r === rate) return;
      rate = r;
      if (state === "playing") { silence(); speakSoon(); }
    }

    return {
      start: start, pause: pause, resume: resume, stop: stop, setRate: setRate,
      state: function () { return state; },
      items: function () { return queue; },
    };
  }

  root.ReadAloud = { toSpeech: toSpeech, splitText: splitText, pickVoice: pickVoice, createReader: createReader };

  /* ---------- 화면 ---------- */
  if (typeof document === "undefined") return;
  var box = document.querySelector("[data-read-aloud]");
  if (!box) return;

  var RATE_KEY = "read-aloud-rate";
  var RATES = { slow: 0.75, normal: 1, fast: 1.3 };
  var mainBtn = box.querySelector("[data-read-main]");
  var stopBtn = box.querySelector("[data-read-stop]");
  var rateBtns = box.querySelectorAll("[data-read-rate]");
  var status = box.querySelector("[data-read-status]");
  var onlineNote = box.querySelector("[data-read-online]");
  var LABEL = { idle: "🔊 소리로 듣기", playing: "⏸ 잠깐 멈춤", paused: "▶ 이어 듣기" };
  var calm = root.matchMedia ? root.matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };

  function say(text) { status.textContent = text; }

  box.hidden = false;
  var synth = root.speechSynthesis;
  if (!synth || !root.SpeechSynthesisUtterance) {
    box.querySelector("[data-read-controls]").hidden = true;
    say("이 브라우저에는 글을 읽어 주는 기능이 없어요. 크롬, 엣지, 사파리에서 이 페이지를 열어 보세요.");
    return;
  }

  var rateName = "normal";
  try { var saved = localStorage.getItem(RATE_KEY); if (Object.prototype.hasOwnProperty.call(RATES, saved)) rateName = saved; } catch (e) { /* 저장이 막힌 브라우저 */ }
  function showRate() {
    rateBtns.forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-read-rate") === rateName)); });
  }
  showRate();

  /* 지금 읽는 문단을 표시하고, 읽는 곳이 화면 밖이면 따라간다. */
  var marked = null;
  function follow(item) {
    var el = item && item.el;
    if (el !== marked) {
      if (marked) marked.classList.remove("read-aloud-now");
      if (el) el.classList.add("read-aloud-now");
      marked = el;
    }
    if (!el) return;
    var r = el.getBoundingClientRect();
    var bar = box.getBoundingClientRect();
    // 문단이 화면보다 길 수 있어, 문단 안에서 지금 문장이 있을 만한 높이를 어림한다.
    var line = r.top + r.height * item.at;
    var above = el.compareDocumentPosition(box) & 4; // 단추보다 위에 있는 글(제목·소개)
    var top = above ? 0 : Math.max(bar.top, 0) + box.offsetHeight;
    var end = r.height > root.innerHeight / 2 ? line + 120 : r.bottom;
    if (line >= top && end <= root.innerHeight) return;
    root.scrollBy({ top: line - box.offsetHeight - 24, behavior: calm.matches ? "auto" : "smooth" });
  }

  var reader = createReader({
    synth: synth,
    makeUtterance: function (t) { return new root.SpeechSynthesisUtterance(t); },
    onItem: follow,
    onState: function (s) {
      mainBtn.textContent = LABEL[s];
      if (s === "idle" && document.activeElement === stopBtn) mainBtn.focus({ preventScroll: true });
      stopBtn.hidden = s === "idle";
      box.classList.toggle("is-on", s !== "idle");
    },
    onProblem: function () { say("소리가 나오지 않아요. ‘이어 듣기’를 눌러 보고, 그래도 안 되면 크롬, 엣지, 사파리에서 열어 보세요."); },
  });

  function collect(limit) {
    var items = [];
    document.querySelectorAll("[data-read-text], article h2, article h3, article p, article li, [data-read-original][open] > *").forEach(function (el) {
      if (el.closest("[hidden]")) return;
      if (el.tagName === "LI" && el.querySelector("p")) return;
      var copy = el.cloneNode(true);
      copy.querySelectorAll("[aria-hidden='true'], script, style, button").forEach(function (x) { x.remove(); });
      splitText(toSpeech(copy.textContent), limit).forEach(function (t, i, all) { items.push({ text: t, el: el, at: i / all.length }); });
    });
    return items;
  }

  // 목소리 목록은 늦게 도착할 수 있다.
  var NO_VOICE = "이 기기에서 한국어 목소리를 찾지 못했어요. 기기 설정의 ‘음성(텍스트 읽어 주기)’에서 한국어를 추가하거나, 다른 브라우저에서 열어 보세요.";
  function checkVoice() {
    var v = pickVoice(synth.getVoices());
    onlineNote.hidden = !v || v.localService;
    if (v && status.textContent === NO_VOICE) say("");
    return v;
  }
  checkVoice();
  if (synth.addEventListener) synth.addEventListener("voiceschanged", checkVoice);
  else synth.onvoiceschanged = checkVoice;

  function begin(voice) {
    // 기기 밖(온라인) 목소리는 15초쯤에서 끊기는 일이 있어 더 짧게 나눈다.
    reader.start(collect(voice.localService ? 100 : 60), voice, RATES[rateName]);
  }
  var waiting = 0;
  function findVoiceThenBegin() {
    clearTimeout(waiting);
    var tries = 0;
    (function look() {
      var v = checkVoice();
      if (v) { say(""); begin(v); return; }
      if (tries++ < 10) { waiting = setTimeout(look, 200); return; }
      say(NO_VOICE);
    })();
  }

  mainBtn.addEventListener("click", function () {
    var s = reader.state();
    if (s === "playing") { reader.pause(); return; }
    say("");
    if (s === "paused") { reader.resume(); return; }
    if (/\btranslated-(ltr|rtl)\b/.test(document.documentElement.className)) {
      say("지금은 다른 언어로 번역해서 보고 있어요. 소리로 듣기는 한국어로 볼 때만 쓸 수 있어요.");
      return;
    }
    findVoiceThenBegin();
  });
  stopBtn.addEventListener("click", function (e) {
    say("");
    reader.stop();
    if (e.detail === 0) mainBtn.focus(); // 자판으로 눌렀으면 초점이 있는 단추가 보이게 한다
  });
  rateBtns.forEach(function (b) {
    b.addEventListener("click", function () {
      rateName = b.getAttribute("data-read-rate");
      try { localStorage.setItem(RATE_KEY, rateName); } catch (e) { /* 저장이 막힌 브라우저 */ }
      showRate();
      reader.setRate(RATES[rateName]);
    });
  });

  // 읽던 글이 화면에서 사라지면(단계를 바꾸면) 멈춘다.
  var watcher = new MutationObserver(function () {
    if (reader.state() !== "idle" && reader.items().some(function (i) { return i.el.closest("[hidden]"); })) reader.stop();
  });
  document.querySelectorAll("[data-difficulty-section]").forEach(function (el) { watcher.observe(el, { attributes: true, attributeFilter: ["hidden"] }); });
  var original = document.querySelector("[data-read-original]");
  if (original) original.addEventListener("toggle", function () {
    if (!original.open && marked && original.contains(marked)) reader.stop();
  });
  root.addEventListener("pagehide", function () { clearTimeout(waiting); reader.stop(); });
})(typeof globalThis !== "undefined" ? globalThis : window);
