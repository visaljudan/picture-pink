import { AppError } from "../core/errors.js";
import { sendError } from "../utils/response.js";
import { logger } from "../utils/logger.js";

/**
 * Catch-all handler for unmatched routes.
 */
export const notFoundHandler = (req, res) => {
  return sendError(
    res,
    404,
    `Route not found: ${req.method} ${req.originalUrl.split("?")[0]}`,
    null,
    "ROUTE_NOT_FOUND"
  );
};

/**
 * Centralized Express error handler (modeled after vsl-tempora error.middleware.ts).
 * Handles AppError, Mongoose validation/cast/duplicate errors, malformed JSON,
 * oversized payloads, and redacts stack traces in production.
 */
export const globalErrorHandler = (err, req, res, _next) => {
  const isProduction = process.env.NODE_ENV === "production";
  let statusCode = 500;
  let errorCode = "SYSTEM_ERROR";
  let message = "Internal Server Error";
  let errorDetails = null;

  if (err instanceof AppError) {
    statusCode = err.statusCode;
    errorCode = err.errorCode;
    message = err.message;
    errorDetails = err.details;
  } else if (err.type === "entity.too.large" || err.status === 413 || err.statusCode === 413) {
    statusCode = 413;
    errorCode = "PAYLOAD_TOO_LARGE";
    message = "Request payload exceeds the maximum allowed size";
  } else if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    statusCode = 400;
    errorCode = "INVALID_JSON";
    message = "Invalid JSON payload structure";
  } else if (err.code === 11000) {
    statusCode = 409;
    errorCode = "CONFLICT";
    const fields = err.keyValue ? Object.keys(err.keyValue) : [];
    message =
      fields.length > 0
        ? `Duplicate value for field: ${fields.join(", ")}`
        : "Duplicate field value entered";
    errorDetails = isProduction ? { fields } : err.keyValue || null;
  } else if (err.name === "ValidationError") {
    statusCode = 400;
    errorCode = "VALIDATION_ERROR";
    const messages = err.errors
      ? Object.values(err.errors).map((val) => val.message)
      : [err.message];
    message = messages[0] || "Invalid data input";
    errorDetails = messages;
  } else if (err.name === "CastError") {
    statusCode = 400;
    errorCode = "INVALID_ID_FORMAT";
    message = `Invalid ID format for path: ${err.path}`;
  } else {
    statusCode = err.statusCode || err.status || 500;
    message = isProduction && statusCode >= 500 ? "Internal Server Error" : err.message || "Internal Server Error";
    errorDetails = isProduction ? null : err.stack || null;
  }

  if (statusCode >= 500) {
    logger.error(`[Server Error] ${err.message}`, {
      path: req.originalUrl?.split("?")[0],
      statusCode,
      errorCode,
      stack: err.stack,
    });
  } else {
    logger.warn(`[Client Error] ${message}`, {
      path: req.originalUrl?.split("?")[0],
      statusCode,
      errorCode,
    });
  }

  return sendError(res, statusCode, message, errorDetails, errorCode);
};
