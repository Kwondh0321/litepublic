import test from "node:test";
import assert from "node:assert/strict";
import { analyzePage } from "../src/analyze.js";

const html = `<!doctype html><html lang="ko"><head><title>교육 신청</title>
<link rel="stylesheet" href="/main.css"><script src="https://analytics.example/tag.js"></script></head>
<body><main><h1>교육 신청</h1><img src="/banner.jpg" alt="교육 일정"><form action="/apply"><label for="email">이메일</label><input id="email" name="email"></form></main></body></html>`;

test("builds an end-to-end comparison with a downloadable document", async () => {
  const result = await analyzePage("https://public.example/program", {
    fetchPage: async () => ({
      html,
      url: new URL("https://public.example/program"),
      transferBytes: 1_000,
      decodedBytes: 1_000,
      charset: "utf-8",
      headers: {},
    }),
    probeResources: async (resources) => ({
      resources,
      probedCount: resources.length,
      omittedCount: 0,
      knownBytes: 500_000,
      knownCount: resources.length,
    }),
  });

  assert.equal(result.source.title, "교육 신청");
  assert.equal(result.original.requests, 4);
  assert.equal(result.lite.requests, 1);
  assert.equal(result.resources.scripts, 1);
  assert.equal(result.resources.images, 1);
  assert.equal(result.resources.trackers, 1);
  assert.ok(result.original.bytes > result.lite.bytes);
  assert.match(result.liteHtml, /LitePublic 경량본/);
  assert.doesNotMatch(result.liteHtml, /<script/i);
});

