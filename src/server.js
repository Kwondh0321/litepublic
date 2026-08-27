import express from "express";
import { config } from "./config.js";

export function createApp() {
  const app = express();

  app.disable("x-powered-by");
  app.use(express.json({ limit: "32kb" }));
  app.use(express.static("public", { extensions: ["html"] }));

  app.get("/api/health", (_request, response) => {
    response.json({ status: "ok", service: "LitePublic" });
  });

  app.use((error, _request, response, _next) => {
    console.error(error);
    response.status(500).json({
      error: "internal_error",
      message: "요청을 처리하지 못했습니다.",
    });
  });

  return app;
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  createApp().listen(config.port, config.host, () => {
    console.log(`LitePublic is running at http://${config.host}:${config.port}`);
  });
}

