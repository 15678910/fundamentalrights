// 익힘 기록: 문제마다 '가장 최근에 맞혔는지'를 이 기기(localStorage)에만 저장한다.
// 한 조항의 문제 중 90% 이상을 가장 최근에 맞혔으면 '익힘'으로 본다.
// 저장소를 못 쓰는 환경에서는 이번 방문 동안만 기억한다(화면은 그대로 동작).
(function (root) {
  var KEY = "mastery-v1";
  var THRESHOLD = 0.9;
  var memory = {};

  function load() {
    try {
      var saved = JSON.parse(root.localStorage.getItem(KEY) || "{}");
      if (saved && typeof saved === "object" && !Array.isArray(saved)) memory = saved;
    } catch (e) { /* 저장소 사용 불가 */ }
    return memory;
  }
  function save() {
    try { root.localStorage.setItem(KEY, JSON.stringify(memory)); } catch (e) { /* 저장소 사용 불가 */ }
  }
  function qid(article, question) { return article + "|" + question; }

  // 문제 하나의 결과를 기록한다. correct가 true면 1, 아니면 0(가장 최근 결과만 남긴다).
  function record(article, question, correct) {
    load();
    memory[qid(article, question)] = correct ? 1 : 0;
    save();
    try { root.dispatchEvent(new root.CustomEvent("mastery:update")); } catch (e) { /* 이벤트 사용 불가 */ }
  }

  // store: { "조|문제": 1|0 }, questions: 그 조항의 문제 글 목록
  function evaluate(store, article, questions) {
    var total = questions.length;
    var tried = 0;
    var correct = 0;
    questions.forEach(function (q) {
      var v = store[qid(article, q)];
      if (v === 0 || v === 1) { tried++; if (v === 1) correct++; }
    });
    var status = "new";
    if (total > 0 && correct / total >= THRESHOLD) status = "mastered";
    else if (tried > 0) status = "practicing";
    return { total: total, tried: tried, correct: correct, status: status };
  }

  function stats(article, questions) { return evaluate(load(), article, questions); }

  function clear() {
    memory = {};
    try { root.localStorage.removeItem(KEY); } catch (e) { /* 저장소 사용 불가 */ }
    try { root.dispatchEvent(new root.CustomEvent("mastery:update")); } catch (e) { /* 이벤트 사용 불가 */ }
  }

  root.Mastery = { THRESHOLD: THRESHOLD, load: load, record: record, evaluate: evaluate, stats: stats, clear: clear };
})(typeof globalThis !== "undefined" ? globalThis : window);
