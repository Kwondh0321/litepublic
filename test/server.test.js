import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createApp } from "../src/server.js";

async function withServer(app, callback) {
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  try {
    const { port } = server.address();
    await callback(`http://127.0.0.1:${port}`);
  } finally {
    server.close();
    await once(server, "close");
  }
}

test("exposes health and structured validation errors", async () => {
  await withServer(createApp(), async (baseUrl) => {
    const health = await fetch(`${baseUrl}/api/health`).then((response) => response.json());
    assert.equal(health.status, "ok");

    const homeResponse = await fetch(baseUrl);
    assert.match(homeResponse.headers.get("content-security-policy"), /frame-ancestors 'none'/);

    const response = await fetch(`${baseUrl}/api/analyze`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ url: "file:///etc/passwd" }),
    });
    assert.equal(response.status, 400);
    assert.equal((await response.json()).error, "unsupported_protocol");
  });
});

test("rate limits repeated analysis requests", async () => {
  await withServer(createApp(), async (baseUrl) => {
    const responses = [];
    for (let index = 0; index < 21; index += 1) {
      responses.push(await fetch(`${baseUrl}/api/analyze`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url: "file:///etc/passwd" }),
      }));
    }
    assert.equal(responses.at(-1).status, 429);
    assert.equal((await responses.at(-1).json()).error, "rate_limited");
  });
});
