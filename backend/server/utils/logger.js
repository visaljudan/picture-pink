import { getRequestContext } from "../core/context.js";

const SENSITIVE_KEY_PATTERN =
  /pass(word)?|secret|token|otp|auth(orization)?|cookie|credential|api[-_]?key|private[-_]?key/i;

const MAX_REDACT_DEPTH = 6;

const LOG_LEVELS = {
  error: 0,
  warn: 1,
  info: 2,
  debug: 3,
};

/**
 * Recursively clones and masks sensitive properties so credentials never leak into logs.
 */
export const redactSensitiveData = (value, depth = 0) => {
  if (value === null || value === undefined || typeof value !== "object") {
    return value;
  }

  if (depth >= MAX_REDACT_DEPTH) {
    return "[TRUNCATED]";
  }

  if (value instanceof Date) {
    return value.toISOString();
  }

  if (value instanceof Error) {
    return {
      name: value.name,
      message: value.message,
      stack: value.stack,
    };
  }

  if (Array.isArray(value)) {
    return value.map((item) => redactSensitiveData(item, depth + 1));
  }

  const plainObj = typeof value.toObject === "function" ? value.toObject() : value;
  const sanitized = {};

  for (const [key, val] of Object.entries(plainObj)) {
    if (SENSITIVE_KEY_PATTERN.test(key)) {
      sanitized[key] = "[REDACTED]";
    } else {
      sanitized[key] = redactSensitiveData(val, depth + 1);
    }
  }

  return sanitized;
};

const resolveThreshold = () => {
  const configured = (process.env.LOG_LEVEL || "").trim().toLowerCase();
  if (configured && configured in LOG_LEVELS) {
    return LOG_LEVELS[configured];
  }
  if (process.env.NODE_ENV === "test") {
    return -1; // Silence logs in tests unless LOG_LEVEL is explicitly set
  }
  return process.env.NODE_ENV === "production" ? LOG_LEVELS.info : LOG_LEVELS.debug;
};

const emitLog = (level, message, meta = undefined) => {
  if (LOG_LEVELS[level] > resolveThreshold()) {
    return;
  }

  const ctx = getRequestContext();
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    service: "picture-pink-backend",
    ...(ctx.traceId ? { traceId: ctx.traceId } : {}),
    ...(ctx.actorId ? { actorId: ctx.actorId } : {}),
    message,
    ...(meta !== undefined ? { meta: redactSensitiveData(meta) } : {}),
  };

  const isProduction = process.env.NODE_ENV === "production";
  const output = isProduction
    ? JSON.stringify(entry)
    : `[${entry.timestamp}] ${level.toUpperCase()}${entry.traceId ? ` [${entry.traceId}]` : ""}: ${message}${
        entry.meta ? ` ${JSON.stringify(entry.meta)}` : ""
      }`;

  if (level === "error") {
    console.error(output);
  } else if (level === "warn") {
    console.warn(output);
  } else {
    console.log(output);
  }
};

export const logger = {
  error: (message, meta) => emitLog("error", message, meta),
  warn: (message, meta) => emitLog("warn", message, meta),
  info: (message, meta) => emitLog("info", message, meta),
  debug: (message, meta) => emitLog("debug", message, meta),
};
