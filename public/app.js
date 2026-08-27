const form = document.querySelector("#analyze-form");
const result = document.querySelector("#result");
const urlInput = document.querySelector("#url");
const submitButton = form.querySelector("button[type=submit]");
let currentController;

const escapeHtml = (value) => String(value)
  .replaceAll("&", "&amp;")
  .replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;")
  .replaceAll('"', "&quot;")
  .replaceAll("'", "&#039;");

function formatBytes(bytes) {
  if (bytes < 1_000) return `${bytes} B`;
  if (bytes < 1_000_000) return `${(bytes / 1_000).toFixed(bytes < 10_000 ? 1 : 0)} KB`;
  return `${(bytes / 1_000_000).toFixed(1)} MB`;
}

function formatTime(milliseconds) {
  if (milliseconds < 1_000) return `${milliseconds}ms`;
  return `${(milliseconds / 1_000).toFixed(1)}초`;
}

function reduction(before, after) {
  if (before <= 0) return 0;
  return Math.max(0, Math.round((1 - (after / before)) * 100));
}

function scoreLabel(score) {
  if (score >= 90) return "매우 포용적";
  if (score >= 75) return "포용적";
  if (score >= 60) return "개선됨";
  return "추가 개선 필요";
}

function renderLoading() {
  result.hidden = false;
  result.className = "result result-loading";
  result.innerHTML = `
    <div class="loader-card" role="status">
      <div class="scanner" aria-hidden="true"><span></span></div>
      <div>
        <p class="eyebrow">Analyzing public access</p>
        <h2>페이지의 무게를 측정하고 있습니다.</h2>
        <p>HTML 구조를 읽고 외부 리소스, 폼, 접근성 신호를 확인합니다.</p>
      </div>
    </div>`;
  result.scrollIntoView({ behavior: "smooth", block: "start" });
}

function renderError(message) {
  result.className = "result";
  result.innerHTML = `
    <div class="error-card" role="alert">
      <span aria-hidden="true">!</span>
      <div><h2>분석을 완료하지 못했습니다.</h2><p>${escapeHtml(message)}</p></div>
    </div>`;
}

function metricCard(label, original, lite, suffix, improvement) {
  return `
    <article class="metric-card">
      <p>${escapeHtml(label)}</p>
      <div class="metric-values">
        <span><small>원본</small><del>${escapeHtml(original)}${suffix}</del></span>
        <span class="metric-arrow" aria-hidden="true">→</span>
        <span><small>경량본</small><strong>${escapeHtml(lite)}${suffix}</strong></span>
      </div>
      <mark>${improvement}% 절감</mark>
    </article>`;
}

function componentBar(label, value) {
  return `
    <div class="component-row">
      <div><span>${escapeHtml(label)}</span><strong>${value}</strong></div>
      <div class="component-track" aria-label="${escapeHtml(label)} ${value}점"><span style="width:${value}%"></span></div>
    </div>`;
}

function renderResult(data) {
  const score = Math.max(0, Math.min(100, Number(data.score.score) || 0));
  const sizeSaved = reduction(data.original.bytes, data.lite.bytes);
  const requestSaved = reduction(data.original.requests, data.lite.requests);
  const timeSaved = reduction(data.original.loadMs, data.lite.loadMs);
  const accessibilityGain = data.lite.accessibility.score - data.original.accessibility.score;
  const lowerBound = data.resources.byteEstimateIsLowerBound
    ? `<p class="measurement-note">외부 리소스 ${data.resources.total}개 중 ${data.resources.measured}개의 크기를 확인했습니다. 원본 용량은 최소 추정치입니다.</p>`
    : `<p class="measurement-note">원본 HTML과 외부 리소스의 전송 크기를 기준으로 계산했습니다.</p>`;

  result.className = "result";
  result.innerHTML = `
    <div class="result-heading">
      <div>
        <p class="eyebrow">Analysis complete</p>
        <h2>${escapeHtml(data.source.title)}</h2>
        <p class="source-url">${escapeHtml(data.source.finalUrl)}</p>
      </div>
      <button class="text-button" id="restart-button" type="button">다른 페이지 분석</button>
    </div>

    <section class="score-panel" aria-labelledby="score-title">
      <div class="score-gauge" style="--score:${score}" aria-label="Digital Inclusion Score ${score}점">
        <div><strong>${score}</strong><span>/ 100</span></div>
      </div>
      <div class="score-copy">
        <p class="score-kicker">Digital Inclusion Score</p>
        <h3 id="score-title">${scoreLabel(score)}</h3>
        <p>저속망에서의 전송 부담, 요청 수, 경량본 크기와 기본 접근성 신호를 종합한 점수입니다.</p>
      </div>
      <div class="score-components">
        ${componentBar("용량 절감", data.score.components.sizeReduction)}
        ${componentBar("요청 절감", data.score.components.requestReduction)}
        ${componentBar("저속망 적합성", data.score.components.lowBandwidthReadiness)}
        ${componentBar("접근성", data.score.components.accessibility)}
      </div>
    </section>

    <section class="comparison" aria-labelledby="comparison-title">
      <div class="section-title"><p class="eyebrow">Before / after</p><h3 id="comparison-title">얼마나 가벼워졌나요?</h3></div>
      <div class="metric-grid">
        ${metricCard("전송 용량", formatBytes(data.original.bytes), formatBytes(data.lite.bytes), "", sizeSaved)}
        ${metricCard("네트워크 요청", data.original.requests, data.lite.requests, "회", requestSaved)}
        ${metricCard("저속 3G 예상", formatTime(data.original.loadMs), formatTime(data.lite.loadMs), "", timeSaved)}
      </div>
      ${lowerBound}
    </section>

    <section class="removed-panel" aria-labelledby="removed-title">
      <div>
        <p class="eyebrow">What changed</p>
        <h3 id="removed-title">서비스는 남기고,<br />부담은 덜었습니다.</h3>
        <p>핵심 텍스트, 링크, 표와 입력폼은 보존하고 실행 코드와 외부 미디어를 제거했습니다.</p>
      </div>
      <dl class="removed-list">
        <div><dt>JavaScript</dt><dd>${data.removed.scripts}<span>개 제거</span></dd></div>
        <div><dt>스타일시트</dt><dd>${data.removed.stylesheets}<span>개 제거</span></dd></div>
        <div><dt>이미지</dt><dd>${data.removed.images}<span>개 대체</span></dd></div>
        <div><dt>추적 리소스</dt><dd>${data.removed.trackers}<span>개 차단</span></dd></div>
        <div><dt>접근성 점수</dt><dd>${data.lite.accessibility.score}<span>${accessibilityGain >= 0 ? `+${accessibilityGain}` : accessibilityGain}점</span></dd></div>
      </dl>
    </section>

    <section class="preview-panel" aria-labelledby="preview-title">
      <div class="preview-toolbar">
        <div><span class="preview-dot"></span><span class="preview-dot"></span><span class="preview-dot"></span></div>
        <p id="preview-title">경량본 미리보기</p>
        <span>${formatBytes(data.lite.bytes)}</span>
      </div>
      <iframe id="lite-preview" title="경량화된 페이지 미리보기" sandbox="allow-forms allow-popups" referrerpolicy="no-referrer"></iframe>
      <div class="preview-actions">
        <p>스크립트 없이 작동하는 단일 HTML 파일입니다.</p>
        <div>
          <a class="secondary-button" id="source-link" target="_blank" rel="noopener noreferrer">원본 열기</a>
          <button class="download-button" id="download-button" type="button">오프라인 HTML 저장 <span aria-hidden="true">↓</span></button>
        </div>
      </div>
    </section>`;

  const iframe = result.querySelector("#lite-preview");
  iframe.srcdoc = data.liteHtml;
  result.querySelector("#source-link").href = data.source.finalUrl;
  result.querySelector("#restart-button").addEventListener("click", () => {
    urlInput.focus();
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
  result.querySelector("#download-button").addEventListener("click", () => {
    const blob = new Blob([data.liteHtml], { type: "text/html;charset=utf-8" });
    const downloadUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const hostname = new URL(data.source.finalUrl).hostname.replace(/[^a-z0-9.-]/gi, "-");
    link.href = downloadUrl;
    link.download = `litepublic-${hostname}.html`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(downloadUrl), 1_000);
  });
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  currentController?.abort();
  currentController = new AbortController();
  submitButton.disabled = true;
  submitButton.querySelector("span:first-child").textContent = "분석 중";
  form.setAttribute("aria-busy", "true");
  renderLoading();

  try {
    const response = await fetch("/api/analyze", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ url: urlInput.value }),
      signal: currentController.signal,
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.message || "서버 응답을 확인해 주세요.");
    renderResult(payload);
  } catch (error) {
    if (error.name !== "AbortError") renderError(error.message || "네트워크 연결을 확인해 주세요.");
  } finally {
    submitButton.disabled = false;
    submitButton.querySelector("span:first-child").textContent = "페이지 분석";
    form.removeAttribute("aria-busy");
  }
});
