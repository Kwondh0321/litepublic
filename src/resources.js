import { load } from "cheerio";
import { safeRequest } from "./fetch-page.js";

const trackerPattern = /(google-analytics|googletagmanager|doubleclick|facebook\.net|connect\.facebook|hotjar|clarity\.ms|segment\.com|mixpanel|adservice|analytics|tracking|tracker|pixel)/i;

function addUrl(values, raw, baseUrl, type) {
  if (!raw || raw.startsWith("data:") || raw.startsWith("blob:")) return;
  try {
    const url = new URL(raw, baseUrl);
    if (["http:", "https:"].includes(url.protocol)) values.push({ url: url.href, type });
  } catch {
    // Invalid resource URLs are ignored.
  }
}

function firstSrcsetUrl(srcset) {
  return srcset?.split(",")[0]?.trim().split(/\s+/)[0];
}

export function extractResources(html, baseUrl) {
  const $ = load(html);
  const values = [];

  $("script[src]").each((_index, element) => addUrl(values, $(element).attr("src"), baseUrl, "script"));
  $("link[rel~=stylesheet][href]").each((_index, element) => addUrl(values, $(element).attr("href"), baseUrl, "stylesheet"));
  $("link[rel~=preload][href], link[rel~=modulepreload][href]").each((_index, element) => addUrl(values, $(element).attr("href"), baseUrl, "preload"));
  $("img[src], video[src], audio[src], source[src], iframe[src]").each((_index, element) => addUrl(values, $(element).attr("src"), baseUrl, element.tagName));
  $("img[srcset], source[srcset]").each((_index, element) => addUrl(values, firstSrcsetUrl($(element).attr("srcset")), baseUrl, "responsive-image"));
  $("video[poster]").each((_index, element) => addUrl(values, $(element).attr("poster"), baseUrl, "image"));

  return [...new Map(values.map((item) => [item.url, item])).values()];
}

async function mapConcurrent(items, concurrency, mapper) {
  const results = new Array(items.length);
  let cursor = 0;

  async function worker() {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      results[index] = await mapper(items[index], index);
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, worker));
  return results;
}

export async function probeResources(resources, options = {}) {
  const limit = options.limit ?? 40;
  const selected = resources.slice(0, limit);
  const probes = await mapConcurrent(selected, 6, async (resource) => {
    try {
      const response = await safeRequest(resource.url, {
        method: "HEAD",
        timeoutMs: options.timeoutMs ?? 4_000,
        maxBytes: 1,
        maxRedirects: 2,
      });
      const length = Number.parseInt(response.headers["content-length"] ?? "", 10);
      return { ...resource, bytes: Number.isFinite(length) && length >= 0 ? length : null };
    } catch {
      return { ...resource, bytes: null };
    }
  });

  return {
    resources: probes,
    probedCount: selected.length,
    omittedCount: Math.max(0, resources.length - selected.length),
    knownBytes: probes.reduce((sum, resource) => sum + (resource.bytes ?? 0), 0),
    knownCount: probes.filter((resource) => resource.bytes !== null).length,
  };
}

export function resourceSummary(resources, pageUrl) {
  const origin = new URL(pageUrl).origin;
  return {
    total: resources.length,
    scripts: resources.filter(({ type }) => type === "script").length,
    stylesheets: resources.filter(({ type }) => type === "stylesheet").length,
    images: resources.filter(({ type }) => ["img", "image", "responsive-image"].includes(type)).length,
    thirdParty: resources.filter(({ url }) => new URL(url).origin !== origin).length,
    trackers: resources.filter(({ url }) => trackerPattern.test(url)).length,
  };
}

