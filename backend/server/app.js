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

import healthRouter from "./routes/health.route.js";
import authRouter from "./routes/auth.route.js";
import userRouter from "./routes/user.route.js";
import postRouter from "./routes/post.route.js";
import saveRouter from "./routes/save.route.js";
import contactRouter from "./routes/contact.route.js";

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

  // Operational health probes
  app.use("/health", healthRouter);

  // Versioned / primary REST API endpoints
  app.use("/api", apiRateLimiter);
  app.use("/api/auth", authRouter);
  app.use("/api/users", userRouter);
  app.use("/api/posts", postRouter);
  app.use("/api/saves", saveRouter);
  app.use("/api/contacts", contactRouter);

  app.use(notFoundHandler);
  app.use(globalErrorHandler);

  return app;
};

export default createApp;
