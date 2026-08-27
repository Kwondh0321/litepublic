import { config } from "./config.js";
import { fetchPage } from "./fetch-page.js";
import { accessibilitySignals, digitalInclusionScore, estimateLoadMs } from "./metrics.js";
import { extractResources, probeResources, resourceSummary } from "./resources.js";
import { createLiteDocument } from "./sanitize.js";
import { parseTargetUrl } from "./url-policy.js";

export async function analyzePage(value, dependencies = {}) {
  const targetUrl = parseTargetUrl(value);
  const pageFetcher = dependencies.fetchPage ?? fetchPage;
  const resourceProber = dependencies.probeResources ?? probeResources;
  const startedAt = performance.now();
  const page = await pageFetcher(targetUrl, {
    maxBytes: config.maxHtmlBytes,
    timeoutMs: config.fetchTimeoutMs,
  });

  const resources = extractResources(page.html, page.url);
  const resourceStats = resourceSummary(resources, page.url);
  const probes = await resourceProber(resources, {
    limit: config.resourceProbeLimit,
    timeoutMs: config.resourceProbeTimeoutMs,
  });
  const liteHtml = createLiteDocument(page.html, page.url);

  const originalBytes = page.transferBytes + probes.knownBytes;
  const liteBytes = Buffer.byteLength(liteHtml);
  const originalAccessibility = accessibilitySignals(page.html);
  const liteAccessibility = accessibilitySignals(liteHtml);
  const original = {
    bytes: originalBytes,
    htmlBytes: page.transferBytes,
    requests: 1 + resources.length,
    loadMs: estimateLoadMs(originalBytes, 1 + resources.length),
    accessibility: originalAccessibility,
  };
  const lite = {
    bytes: liteBytes,
    htmlBytes: liteBytes,
    requests: 1,
    loadMs: estimateLoadMs(liteBytes, 1),
    accessibility: liteAccessibility,
  };

  return {
    source: {
      requestedUrl: targetUrl.href,
      finalUrl: page.url.href,
      title: /<title[^>]*>([\s\S]*?)<\/title>/i.exec(page.html)?.[1]?.replace(/<[^>]*>/g, "").trim() || page.url.hostname,
      charset: page.charset,
    },
    original,
    lite,
    score: digitalInclusionScore(original, lite),
    resources: {
      ...resourceStats,
      measured: probes.knownCount,
      probed: probes.probedCount,
      omittedFromMeasurement: probes.omittedCount,
      byteEstimateIsLowerBound: probes.knownCount < resources.length,
    },
    removed: {
      scripts: resourceStats.scripts,
      stylesheets: resourceStats.stylesheets,
      images: resourceStats.images,
      trackers: resourceStats.trackers,
      thirdParty: resourceStats.thirdParty,
    },
    liteHtml,
    analyzedAt: new Date().toISOString(),
    analysisMs: Math.round(performance.now() - startedAt),
  };
}

