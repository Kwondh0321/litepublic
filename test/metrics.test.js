import test from "node:test";
import assert from "node:assert/strict";
import { digitalInclusionScore, estimateLoadMs } from "../src/metrics.js";

test("rewards smaller payloads, fewer requests, and accessible output", () => {
  const original = { bytes: 2_000_000, requests: 80, accessibility: { score: 45 } };
  const lite = { bytes: 50_000, requests: 1, accessibility: { score: 100 } };
  const result = digitalInclusionScore(original, lite);

  assert.ok(result.score >= 95);
  assert.equal(result.components.lowBandwidthReadiness, 100);
  assert.ok(result.components.sizeReduction > 95);
});

test("load estimate accounts for bytes and round trips", () => {
  assert.ok(estimateLoadMs(1_000_000, 20) > estimateLoadMs(100_000, 1));
});

