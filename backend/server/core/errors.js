/**
 * Centralized operational application errors (inspired by vsl-tempora BaseError).
 * Allows controllers/services to throw semantic errors that map cleanly to HTTP responses.
 */
export class AppError extends Error {
  constructor(
    message,
    statusCode = 500,
    errorCode = "SYSTEM_ERROR",
    details = null,
    isOperational = true
  ) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.errorCode = errorCode;
    this.details = details;
    this.isOperational = isOperational;
    Error.captureStackTrace?.(this, this.constructor);
  }
}

export class BadRequestError extends AppError {
  constructor(message = "Bad Request", errorCode = "BAD_REQUEST", details = null) {
    super(message, 400, errorCode, details);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = "Unauthorized", errorCode = "UNAUTHORIZED", details = null) {
    super(message, 401, errorCode, details);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = "Access denied. Insufficient permissions.", errorCode = "FORBIDDEN") {
    super(message, 403, errorCode);
  }
}

export class NotFoundError extends AppError {
  constructor(message = "Resource not found", errorCode = "NOT_FOUND") {
    super(message, 404, errorCode);
  }
}

export class ConflictError extends AppError {
  constructor(message = "Resource already exists", errorCode = "CONFLICT", details = null) {
    super(message, 409, errorCode, details);
  }
}

export class UnprocessableEntityError extends AppError {
  constructor(message = "Validation failed", errorCode = "VALIDATION_ERROR", details = null) {
    super(message, 422, errorCode, details);
  }
}

export class TooManyRequestsError extends AppError {
  constructor(
    message = "Too many requests. Please try again later.",
    errorCode = "RATE_LIMIT_EXCEEDED"
  ) {
    super(message, 429, errorCode);
  }
}

export class InternalServerError extends AppError {
  constructor(message = "Internal Server Error", errorCode = "INTERNAL_ERROR") {
    super(message, 500, errorCode, null, false);
  }
}
