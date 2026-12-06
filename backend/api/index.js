import express from "express";
import { validateConfig } from "../server/config/env.js";
import { createApp } from "../server/app.js";
import { connectDB } from "../server/core/db.js";
import { logger } from "../server/utils/logger.js";

let cachedApp = null;
let cachedConfig = null;
let cachedConfigErrors = null;

const initApp = () => {
  if (cachedApp || cachedConfigErrors) return;

  const validation = validateConfig(process.env);
  if (!validation.success) {
    cachedConfigErrors = validation.errors;
    logger.error("Serverless configuration error", { errors: validation.errors });
    return;
  }

  cachedConfig = validation.config;
  cachedApp = createApp(cachedConfig);
};

const requiresDatabase = (url = "") => {
  const pathname = String(url).split("?")[0];
  return (
    pathname.startsWith("/api/") ||
    pathname === "/api" ||
    pathname === "/health/readiness" ||
    pathname === "/health"
  );
};

const vercelApp = express();

vercelApp.use((req, res, next) => {
  Promise.resolve()
    .then(async () => {
      initApp();

      if (cachedConfigErrors) {
        return res.status(500).json({
          success: false,
          statusCode: 500,
          message: "Backend environment configuration is incomplete or invalid.",
          errorCode: "CONFIG_ERROR",
          errors: cachedConfigErrors,
        });
      }

      if (requiresDatabase(req.url) && cachedConfig?.mongoUri) {
        try {
          await connectDB(cachedConfig.mongoUri);
        } catch (err) {
          logger.error("Failed to connect to MongoDB in serverless handler", {
            message: err instanceof Error ? err.message : String(err),
          });
          return res.status(503).json({
            success: false,
            statusCode: 503,
            message: "Database connection unavailable. Please try again shortly.",
            errorCode: "DB_UNAVAILABLE",
          });
        }
      }

      return cachedApp(req, res, next);
    })
    .catch(next);
});

export default vercelApp;
