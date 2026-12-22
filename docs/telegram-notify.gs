/**
 * 참여 신청·제안 글 → 텔레그램 알림 중계 (Google Apps Script)
 *
 * 설치: script.google.com → 새 프로젝트 → 이 코드를 붙여 넣기
 * → 프로젝트 설정(톱니바퀴) → 스크립트 속성에 두 개 추가
 *     BOT_TOKEN = BotFather가 준 토큰
 *     CHAT_ID   = 내 채팅 번호
 * → 배포 → 새 배포 → 유형 '웹 앱' → 실행 사용자 '나', 액세스 '모든 사용자' → 배포
 * → 나온 '웹 앱 URL'을 src/data/participants.ts 의 notify.url 에 넣는다.
 *
 * 토큰은 이 파일에 쓰지 말고 반드시 '스크립트 속성'에만 둔다.
 */
function doPost(e) {
  try {
    var p = PropertiesService.getScriptProperties();
    var token = p.getProperty("BOT_TOKEN");
    var chat = p.getProperty("CHAT_ID");
    if (!token || !chat) return ContentService.createTextOutput("no-config");

    var d = JSON.parse(e.postData.contents);

    // 도배 방지: 종류별로 1분에 20건까지만 전달(화면에서 제안 글이 몰려도 참여 신청 알림은 온다)
    var cache = CacheService.getScriptCache();
    var key = d.kind === "suggestion" ? "n-suggestion" : "n";
    var n = Number(cache.get(key) || 0);
    if (n >= 20) return ContentService.createTextOutput("limited");
    cache.put(key, String(n + 1), 60);

    // 줄바꿈을 없애 가짜 안내 줄을 만들지 못하게 한다.
    var cut = function (v, max) { return String(v == null ? "" : v).replace(/[\r\n\u2028\u2029]+/g, " ").slice(0, max); };
    // 남이 쓴 글의 주소는 누를 수 없게 끊는다.
    var safe = function (v, max) { return cut(v, max).replace(/:\/\//g, "[://]").replace(/([A-Za-z0-9])\.([A-Za-z]{2,})/g, "$1[.]$2"); };
    var text =
      "새 참여 신청\n" +
      "분야: " + safe(d.field, 40) + "\n" +
      "닉네임: " + safe(d.nickname, 30) + " " + safe(d.avatar, 8) + "\n" +
      "공개: " + safe(d.consent, 20) + "\n" +
      "연락처: " + safe(d.contact, 100);

    if (d.kind === "suggestion") {
      text =
        "새 제안 글 (이미 공개됨)\n" +
        "분류: " + safe(d.topic, 40) + "\n" +
        "별명: " + safe(d.nickname, 30) + "\n" +
        "내용: " + safe(d.body, 500) + "\n" +
        "지우기: https://fundamentalrights.kr/admin";
    }

    UrlFetchApp.fetch("https://api.telegram.org/bot" + token + "/sendMessage", {
      method: "post",
      contentType: "application/json",
      payload: JSON.stringify({ chat_id: chat, text: text, link_preview_options: { is_disabled: true } }),
      muteHttpExceptions: true,
    });
    return ContentService.createTextOutput("ok");
  } catch (err) {
    return ContentService.createTextOutput("error");
  }
}
