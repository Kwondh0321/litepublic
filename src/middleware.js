import { AppError } from "./errors.js";

export function securityHeaders(_request, response, next) {
  response.set({
    "content-security-policy": "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self' http: https:",
    "permissions-policy": "camera=(), microphone=(), geolocation=(), payment=()",
    "referrer-policy": "no-referrer",
    "x-content-type-options": "nosniff",
    "x-frame-options": "DENY",
  });
  next();
}

export function createRateLimiter({ limit, windowMs = 60_000 }) {
  const clients = new Map();

  return (request, response, next) => {
    const now = Date.now();
    const key = request.ip;
    const current = clients.get(key);
    const entry = !current || current.resetAt <= now
      ? { count: 0, resetAt: now + windowMs }
      : current;
    entry.count += 1;
    clients.set(key, entry);

    if (clients.size > 1_000) {
      for (const [client, value] of clients) {
        if (value.resetAt <= now) clients.delete(client);
      }
    }

    response.set({
      "ratelimit-limit": String(limit),
      "ratelimit-remaining": String(Math.max(0, limit - entry.count)),
      "ratelimit-reset": String(Math.ceil((entry.resetAt - now) / 1_000)),
    });

    if (entry.count > limit) {
      response.set("retry-after", String(Math.ceil((entry.resetAt - now) / 1_000)));
      next(new AppError(429, "rate_limited", "분석 요청이 너무 많습니다. 잠시 후 다시 시도해 주세요."));
      return;
    }

    next();
  };
}

