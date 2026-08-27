const form = document.querySelector("#analyze-form");
const result = document.querySelector("#result");

form.addEventListener("submit", (event) => {
  event.preventDefault();
  result.hidden = false;
  result.innerHTML = "<p>분석 엔진을 준비하고 있습니다.</p>";
});

