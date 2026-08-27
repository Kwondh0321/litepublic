import express from "express";
import { config } from "./config.js";
import { analyzePage } from "./analyze.js";
import { AppError } from "./errors.js";

export function createApp(dependencies = {}) {
  const app = express();

  app.disable("x-powered-by");
  app.use(express.json({ limit: "32kb" }));
  app.use(express.static("public", { extensions: ["html"] }));

  app.get("/api/health", (_request, response) => {
    response.json({ status: "ok", service: "LitePublic" });
  });

  app.post("/api/analyze", async (request, response, next) => {
    try {
      if (typeof request.body?.url !== "string" || request.body.url.length > 2_048) {
        throw new AppError(400, "invalid_url", "분석할 URL을 입력해 주세요.");
      }
      const result = await analyzePage(request.body.url.trim(), dependencies);
      response.set("cache-control", "no-store").json(result);
    } catch (error) {
      next(error);
    }
  });

  app.use((_request, response) => {
    response.status(404).json({ error: "not_found", message: "요청한 경로를 찾을 수 없습니다." });
  });

  app.use((error, _request, response, _next) => {
    if (!(error instanceof AppError)) console.error(error);
    response.status(error instanceof AppError ? error.status : 500).json({
      error: error instanceof AppError ? error.code : "internal_error",
      message: error instanceof AppError ? error.message : "요청을 처리하지 못했습니다.",
      ...(error instanceof AppError && error.details ? { details: error.details } : {}),
    });
  });

  return app;
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  createApp().listen(config.port, config.host, () => {
    console.log(`LitePublic is running at http://${config.host}:${config.port}`);
  });
}
