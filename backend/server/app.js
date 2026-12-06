import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import morgan from "morgan";

import { parseCorsOrigins, parseTrustProxy } from "./config/env.js";
import { securityHeaders } from "./middlewares/security.middleware.js";
import { requestTracer } from "./middlewares/tracing.middleware.js";
import { mongoSanitize } from "./middlewares/sanitize.middleware.js";
import { apiRateLimiter } from "./middlewares/rate-limit.middleware.js";
import { globalErrorHandler, notFoundHandler } from "./middlewares/error.middleware.js";
import { registerSwagger } from "./docs/swagger.js";

import healthRouter from "./routes/health.route.js";
import authRouter from "./routes/auth.route.js";
import userRouter from "./routes/user.route.js";
import postRouter from "./routes/post.route.js";
import categoryRouter from "./routes/category.route.js";
import saveRouter from "./routes/save.route.js";
import contactRouter from "./routes/contact.route.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const LANDING_PAGE_PATH = path.join(__dirname, "views", "index.html");

const FALLBACK_LANDING_HTML = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Picture Pink API</title>
  </head>
  <body style="font-family:system-ui,sans-serif;background:#0b0b0f;color:#f4f4f5;display:grid;place-items:center;min-height:100vh;margin:0;padding:24px;">
    <main style="max-width:520px;text-align:center;">
      <h1 style="margin:0 0 8px;">Picture Pink API</h1>
      <p style="color:#a1a1aa;margin:0 0 20px;">REST API Gateway managed by Rady.</p>
      <p>
        <a href="/api-docs" style="color:#fb7185;margin-right:16px;">Swagger UI</a>
        <a href="/api-docs-json" style="color:#fb7185;margin-right:16px;">OpenAPI JSON</a>
        <a href="/health" style="color:#fb7185;">Health</a>
      </p>
    </main>
  </body>
</html>`;

const loadLandingPageHtml = () => {
  try {
    return fs.readFileSync(LANDING_PAGE_PATH, "utf8");
  } catch {
    return FALLBACK_LANDING_HTML;
  }
};

const LANDING_PAGE_HTML = loadLandingPageHtml();

/**
 * Pure Express application factory (decoupled from port binding & DB boot for testability).
 */
export const createApp = (options = {}) => {
  const app = express();

  const nodeEnv = options.nodeEnv || process.env.NODE_ENV || "development";
  const isProduction = nodeEnv === "production";
  const isTest = nodeEnv === "test";

  const corsOrigins =
    options.corsOrigins !== undefined
      ? options.corsOrigins
      : parseCorsOrigins(
          process.env.CORS_ORIGIN ||
            process.env.ALLOWED_ORIGINS ||
            (isProduction ? "" : "http://localhost:5173")
        );

  const trustProxy =
    options.trustProxy !== undefined
      ? options.trustProxy
      : parseTrustProxy(process.env.TRUST_PROXY);

  const bodyLimit = options.bodyLimit || process.env.BODY_LIMIT || "1mb";

  app.disable("x-powered-by");
  app.set("trust proxy", trustProxy);

  app.use(securityHeaders);
  app.use(requestTracer);

  app.use(
    cors({
      origin: corsOrigins,
      credentials: corsOrigins !== "*",
    })
  );

  app.use(cookieParser());
  app.use(express.json({ limit: bodyLimit }));
  app.use(express.urlencoded({ extended: true, limit: bodyLimit }));
  app.use(mongoSanitize);

  if (!isProduction && !isTest) {
    app.use(morgan("dev"));
  }

  // Root API Gateway landing page (links to /api-docs, /api-docs-json, /health)
  app.get("/", (_req, res) => {
    return res.status(200).type("html").send(LANDING_PAGE_HTML);
  });

  // Interactive OpenAPI 3.0 / Swagger UI documentation
  registerSwagger(app);

  // Operational health probes
  app.use("/health", healthRouter);

  // Primary REST API endpoints
  app.use("/api", apiRateLimiter);
  app.use("/api/auth", authRouter);
  app.use("/api/users", userRouter);
  app.use("/api/posts", postRouter);
  app.use("/api/categories", categoryRouter);
  app.use("/api/saves", saveRouter);
  app.use("/api/contacts", contactRouter);

  app.use(notFoundHandler);
  app.use(globalErrorHandler);

  return app;
};

export default createApp;
