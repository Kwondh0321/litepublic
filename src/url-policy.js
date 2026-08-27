import dns from "node:dns/promises";
import net from "node:net";
import ipaddr from "ipaddr.js";
import { AppError } from "./errors.js";

const blockedHostnames = new Set([
  "localhost",
  "localhost.localdomain",
  "metadata.google.internal",
  "metadata.google.internal.",
]);

export function isPrivateIp(address) {
  try {
    let parsed = ipaddr.parse(address.replace(/^\[|\]$/g, ""));
    if (parsed.kind() === "ipv6" && parsed.isIPv4MappedAddress()) parsed = parsed.toIPv4Address();
    return parsed.range() !== "unicast";
  } catch {
    return true;
  }
}

export function parseTargetUrl(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new AppError(400, "invalid_url", "올바른 URL을 입력해 주세요.");
  }

  if (!['http:', 'https:'].includes(url.protocol)) {
    throw new AppError(400, "unsupported_protocol", "HTTP 또는 HTTPS 주소만 분석할 수 있습니다.");
  }

  if (url.username || url.password) {
    throw new AppError(400, "credentials_not_allowed", "로그인 정보가 포함된 URL은 분석할 수 없습니다.");
  }

  const allowedPort = url.protocol === "https:" ? "443" : "80";
  if (url.port && url.port !== allowedPort) {
    throw new AppError(400, "unsupported_port", "표준 HTTP/HTTPS 포트만 분석할 수 있습니다.");
  }

  url.hash = "";
  return url;
}

export async function resolvePublicTarget(value) {
  const url = parseTargetUrl(value instanceof URL ? value.href : value);
  const hostname = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");

  if (blockedHostnames.has(hostname) || hostname.endsWith(".localhost") || hostname.endsWith(".local")) {
    throw new AppError(403, "private_target", "공개 인터넷 주소만 분석할 수 있습니다.");
  }

  const literalFamily = net.isIP(hostname);
  const addresses = literalFamily
    ? [{ address: hostname, family: literalFamily }]
    : await dns.lookup(hostname, { all: true, verbatim: true }).catch(() => {
        throw new AppError(422, "dns_failed", "도메인 주소를 찾을 수 없습니다.");
      });

  if (addresses.length === 0 || addresses.some(({ address }) => isPrivateIp(address))) {
    throw new AppError(403, "private_target", "공개 인터넷 주소만 분석할 수 있습니다.");
  }

  return { url, addresses };
}
