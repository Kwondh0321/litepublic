import http from "node:http";
import https from "node:https";
import { brotliDecompressSync, gunzipSync, inflateSync } from "node:zlib";
import iconv from "iconv-lite";
import { AppError } from "./errors.js";
import { resolvePublicTarget } from "./url-policy.js";

const USER_AGENT = "LitePublic/0.1 (+https://github.com/kwondh0321/litepublic)";

export function createPinnedLookup(selected) {
  return (_hostname, options, callback) => {
    if (options?.all) callback(null, [selected]);
    else callback(null, selected.address, selected.family);
  };
}

function decompress(buffer, encoding, limit) {
  const options = { maxOutputLength: limit };
  if (encoding.includes("gzip")) return gunzipSync(buffer, options);
  if (encoding.includes("br")) return brotliDecompressSync(buffer, options);
  if (encoding.includes("deflate")) return inflateSync(buffer, options);
  return buffer;
}

function detectCharset(contentType, buffer) {
  const headerMatch = contentType.match(/charset\s*=\s*["']?([^;\s"']+)/i);
  if (headerMatch) return headerMatch[1].toLowerCase();

  const head = buffer.subarray(0, 4096).toString("latin1");
  const metaMatch = head.match(/<meta[^>]+charset\s*=\s*["']?([^\s"'/>]+)/i)
    ?? head.match(/<meta[^>]+content\s*=\s*["'][^"']*charset=([^\s"';]+)/i);
  return metaMatch?.[1]?.toLowerCase() ?? "utf-8";
}

function normalizeCharset(charset) {
  if (["ks_c_5601-1987", "ks_c_5601-1989", "x-windows-949"].includes(charset)) return "cp949";
  return iconv.encodingExists(charset) ? charset : "utf-8";
}

function requestOnce(target, { method, timeoutMs, maxBytes }) {
  const { url, addresses } = target;
  const selected = addresses[0];
  const transport = url.protocol === "https:" ? https : http;

  return new Promise((resolve, reject) => {
    const request = transport.request(url, {
      method,
      headers: {
        "user-agent": USER_AGENT,
        accept: method === "HEAD" ? "*/*" : "text/html,application/xhtml+xml;q=0.9,text/plain;q=0.5",
        "accept-encoding": "gzip, deflate, br",
      },
      lookup: createPinnedLookup(selected),
      servername: url.hostname,
    });

    request.setTimeout(timeoutMs, () => request.destroy(new AppError(504, "fetch_timeout", "원본 페이지 응답 시간이 너무 깁니다.")));
    request.on("error", (error) => reject(error instanceof AppError ? error : new AppError(502, "fetch_failed", "원본 페이지에 연결하지 못했습니다.")));
    request.on("response", (response) => {
      const chunks = [];
      let receivedBytes = 0;

      response.on("data", (chunk) => {
        receivedBytes += chunk.length;
        if (receivedBytes > maxBytes) {
          request.destroy(new AppError(413, "page_too_large", "원본 HTML이 분석 가능한 크기를 초과했습니다."));
          return;
        }
        chunks.push(chunk);
      });
      response.on("end", () => resolve({
        status: response.statusCode ?? 0,
        headers: response.headers,
        buffer: Buffer.concat(chunks),
        transferBytes: receivedBytes,
      }));
    });

    request.end();
  });
}

export async function safeRequest(value, options = {}) {
  const method = options.method ?? "GET";
  const timeoutMs = options.timeoutMs ?? 12_000;
  const maxBytes = options.maxBytes ?? 5_000_000;
  const maxRedirects = options.maxRedirects ?? 5;
  let url = value instanceof URL ? value : new URL(value);

  for (let redirect = 0; redirect <= maxRedirects; redirect += 1) {
    const target = await resolvePublicTarget(url);
    const response = await requestOnce(target, { method, timeoutMs, maxBytes });

    if ([301, 302, 303, 307, 308].includes(response.status) && response.headers.location) {
      if (redirect === maxRedirects) throw new AppError(422, "too_many_redirects", "리디렉션이 너무 많습니다.");
      url = new URL(response.headers.location, url);
      continue;
    }

    return { ...response, finalUrl: url };
  }

  throw new AppError(422, "too_many_redirects", "리디렉션이 너무 많습니다.");
}

export async function fetchPage(url, options = {}) {
  const response = await safeRequest(url, options);
  if (response.status < 200 || response.status >= 400) {
    throw new AppError(422, "upstream_status", `원본 페이지가 HTTP ${response.status}로 응답했습니다.`);
  }

  const contentType = String(response.headers["content-type"] ?? "").toLowerCase();
  if (contentType && !contentType.includes("html") && !contentType.includes("text/plain")) {
    throw new AppError(415, "not_html", "HTML 문서만 경량화할 수 있습니다.");
  }

  let decodedBuffer;
  try {
    decodedBuffer = decompress(response.buffer, String(response.headers["content-encoding"] ?? "").toLowerCase(), options.maxBytes ?? 5_000_000);
  } catch {
    throw new AppError(413, "page_too_large", "압축을 푼 HTML이 분석 가능한 크기를 초과했습니다.");
  }

  const charset = normalizeCharset(detectCharset(contentType, decodedBuffer));
  return {
    html: iconv.decode(decodedBuffer, charset),
    url: response.finalUrl,
    transferBytes: response.transferBytes,
    decodedBytes: decodedBuffer.length,
    charset,
    headers: response.headers,
  };
}
