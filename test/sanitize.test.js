import test from "node:test";
import assert from "node:assert/strict";
import { load } from "cheerio";
import { createLiteDocument } from "../src/sanitize.js";
import { accessibilitySignals } from "../src/metrics.js";

const source = `<!doctype html>
<html><head><title>민원 안내</title><script src="/track.js"></script><style>body{display:none}</style></head>
<body onload="steal()"><div class="shell"><h1>전입 신고</h1><img src="hero.jpg" alt="신청 절차 안내도">
<p>온라인으로 신청할 수 있습니다.</p><a href="/apply" onclick="steal()">신청 안내</a>
<form action="/submit" method="POST"><label for="name">이름</label><input id="name" name="name"><button>제출</button></form>
<iframe src="https://tracker.example/frame"></iframe></div></body></html>`;

test("creates a script-free, self-contained document while preserving content and forms", () => {
  const output = createLiteDocument(source, "https://public.example/service");
  const $ = load(output);

  assert.equal($("script,link,img,iframe").length, 0);
  assert.equal($("style").length, 1);
  assert.match($("body").text(), /전입 신고/);
  assert.match($("body").text(), /이미지 설명: 신청 절차 안내도/);
  assert.equal($(".lp-image-note").length, 1);
  assert.equal($("a").filter((_index, element) => $(element).text() === "신청 안내").attr("href"), "https://public.example/apply");
  assert.equal($("form").attr("action"), "https://public.example/submit");
  assert.equal($("form").attr("method"), "post");
  assert.equal($("[onclick], [onload]").length, 0);
  assert.equal($("main").length, 1);
});

test("improves baseline accessibility signals", () => {
  const before = accessibilitySignals(source);
  const after = accessibilitySignals(createLiteDocument(source, "https://public.example/service"));
  assert.ok(after.score > before.score);
  assert.equal(after.checks.language, true);
  assert.equal(after.checks.mainLandmark, true);
});
