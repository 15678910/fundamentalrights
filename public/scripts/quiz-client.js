document.querySelectorAll("[data-quiz]").forEach((quiz)=>{
  const answer = Number(quiz.dataset.answer);
  const result = quiz.querySelector("[data-quiz-result]");
  quiz.querySelectorAll("[data-quiz-option]").forEach((btn)=>{
    btn.addEventListener("click", ()=>{
      const selected = Number(btn.dataset.quizOption);
      const correct = selected === answer;
      result.hidden = false;
      result.textContent = (correct ? "⭕ 정답! " : "❌ 아쉬워요. ") + (quiz.dataset.explanation || "");
      result.style.color = correct ? "#16a34a" : "#dc2626";
      // 조항별 익힘 기록(익힘 지도·공부 도우미에서 쓴다)
      if (window.Mastery && quiz.dataset.quizArticle && quiz.dataset.quizQ) {
        window.Mastery.record(Number(quiz.dataset.quizArticle), quiz.dataset.quizQ, correct);
      }
    });
  });
});
