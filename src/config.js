const numberFromEnv = (name, fallback) => {
  const parsed = Number.parseInt(process.env[name] ?? "", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

export const config = Object.freeze({
  host: process.env.HOST ?? "127.0.0.1",
  port: numberFromEnv("PORT", 3000),
  maxHtmlBytes: numberFromEnv("MAX_HTML_BYTES", 5_000_000),
  fetchTimeoutMs: numberFromEnv("FETCH_TIMEOUT_MS", 12_000),
  resourceProbeLimit: numberFromEnv("RESOURCE_PROBE_LIMIT", 40),
  resourceProbeTimeoutMs: numberFromEnv("RESOURCE_PROBE_TIMEOUT_MS", 4_000),
  analyzeRateLimit: numberFromEnv("ANALYZE_RATE_LIMIT", 20),
});
