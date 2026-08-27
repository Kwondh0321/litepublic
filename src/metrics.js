import { load } from "cheerio";

const clamp = (value, min = 0, max = 100) => Math.min(max, Math.max(min, value));

function escapeSelector(value) {
  return value.replace(/["\\]/g, "\\$&");
}

export function accessibilitySignals(html) {
  const $ = load(html);
  const images = $("img");
  const controls = $("input:not([type=hidden]), select, textarea");
  let imagesWithAlt = 0;
  let labeledControls = 0;

  images.each((_index, image) => {
    if ($(image).is("[alt]")) imagesWithAlt += 1;
  });
  controls.each((_index, control) => {
    const id = $(control).attr("id");
    if (
      $(control).attr("aria-label")
      || $(control).attr("aria-labelledby")
      || $(control).closest("label").length
      || (id && $(`label[for="${escapeSelector(id)}"]`).length)
    ) labeledControls += 1;
  });

  const checks = {
    language: Boolean($("html").attr("lang")),
    title: Boolean($("title").text().trim()),
    mainLandmark: $("main, [role=main]").length > 0,
    heading: $("h1, h2").length > 0,
    imageAltRatio: images.length === 0 ? 1 : imagesWithAlt / images.length,
    formLabelRatio: controls.length === 0 ? 1 : labeledControls / controls.length,
  };

  const score = Math.round(
    (Number(checks.language) * 15)
    + (Number(checks.title) * 15)
    + (Number(checks.mainLandmark) * 20)
    + (Number(checks.heading) * 10)
    + (checks.imageAltRatio * 20)
    + (checks.formLabelRatio * 20),
  );

  return {
    score,
    checks,
    totals: { images: images.length, imagesWithAlt, controls: controls.length, labeledControls },
  };
}

export function estimateLoadMs(bytes, requests, profile = "slow3g") {
  const profiles = {
    slow2g: { bytesPerSecond: 50 * 1024, roundTripMs: 600, parallel: 3 },
    slow3g: { bytesPerSecond: 187.5 * 1024, roundTripMs: 300, parallel: 4 },
  };
  const network = profiles[profile] ?? profiles.slow3g;
  const transferMs = (bytes / network.bytesPerSecond) * 1000;
  const requestMs = Math.ceil(Math.max(1, requests) / network.parallel) * network.roundTripMs;
  return Math.round(transferMs + requestMs);
}

export function digitalInclusionScore(original, lite) {
  const sizeReduction = original.bytes > 0 ? 1 - (lite.bytes / original.bytes) : 0;
  const requestReduction = original.requests > 0 ? 1 - (lite.requests / original.requests) : 0;
  const payloadFitness = lite.bytes <= 100_000
    ? 100
    : clamp(100 - (Math.log2(lite.bytes / 100_000) * 25));

  const components = {
    sizeReduction: Math.round(clamp(sizeReduction * 100)),
    requestReduction: Math.round(clamp(requestReduction * 100)),
    lowBandwidthReadiness: Math.round(payloadFitness),
    accessibility: lite.accessibility.score,
  };

  const score = Math.round(
    (components.sizeReduction * 0.3)
    + (components.requestReduction * 0.2)
    + (components.lowBandwidthReadiness * 0.25)
    + (components.accessibility * 0.25),
  );

  return { score, components };
}
