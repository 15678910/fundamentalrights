// 답을 고르면 카드가 뒤집히며 정답과 해설이 나온다(움직임 줄이기 설정에서는 바로 보여 준다)
const quizCalm = window.matchMedia("(prefers-reduced-motion: reduce)");
document.querySelectorAll("[data-quiz]").forEach((quiz)=>{
  const answer = Number(quiz.dataset.answer);
  const result = quiz.querySelector("[data-quiz-result]");
  quiz.querySelectorAll("[data-quiz-option]").forEach((btn)=>{
    const reveal = ()=>{
      const selected = Number(btn.dataset.quizOption);
      const correct = selected === answer;
      result.hidden = false;
      result.textContent = (correct ? "⭕ 정답! " : "❌ 아쉬워요. ") + (quiz.dataset.explanation || "");
      result.style.color = correct ? "#16a34a" : "#dc2626";
      // 조항별 익힘 기록(익힘 지도·공부 도우미에서 쓴다)
      if (window.Mastery && quiz.dataset.quizArticle && quiz.dataset.quizQ) {
        window.Mastery.record(Number(quiz.dataset.quizArticle), quiz.dataset.quizQ, correct);
      }
    };
    btn.addEventListener("click", ()=>{
      if (quizCalm.matches) { reveal(); return; }
      if (quiz.classList.contains("quiz-flip")) return;
      quiz.classList.add("quiz-flip");
      setTimeout(reveal, 220);
      setTimeout(()=>quiz.classList.remove("quiz-flip"), 460);
    });
  });
});
