import crypto from "node:crypto";
import { requestContext } from "../core/context.js";
import { logger } from "../utils/logger.js";

const isHealthEndpoint = (url) => {
  const pathOnly = (url || "").split("?")[0];
  return pathOnly === "/health" || pathOnly.startsWith("/health/");
};

/**
 * Injects a unique X-Trace-Id header onto every HTTP request, binds AsyncLocalStorage
 * context, and logs request lifecycle with sensitive data stripped.
 */
export const requestTracer = (req, res, next) => {
  const incomingTraceId = req.headers["x-trace-id"];
  const traceId =
    typeof incomingTraceId === "string" && /^[a-zA-Z0-9_-]{8,64}$/.test(incomingTraceId)
      ? incomingTraceId
      : crypto.randomUUID();

  req.traceId = traceId;
  res.setHeader("X-Trace-Id", traceId);

  const start = Date.now();
  const safePath = (req.originalUrl || req.url || "").split("?")[0];
  const ipAddress = req.ip || req.socket?.remoteAddress || "unknown";

  res.on("finish", () => {
    const durationMs = Date.now() - start;
    const { statusCode } = res;

    if (isHealthEndpoint(safePath) && statusCode < 400) {
      return;
    }

    const logMeta = {
      method: req.method,
      path: safePath,
      statusCode,
      durationMs,
      ip: ipAddress,
    };

    if (statusCode >= 500) {
      logger.error(`${req.method} ${safePath} [${statusCode}] ${durationMs}ms`, logMeta);
    } else if (statusCode >= 400) {
      logger.warn(`${req.method} ${safePath} [${statusCode}] ${durationMs}ms`, logMeta);
    } else {
      logger.info(`${req.method} ${safePath} [${statusCode}] ${durationMs}ms`, logMeta);
    }
  });

  requestContext.run({ traceId, ipAddress }, () => {
    next();
  });
};
