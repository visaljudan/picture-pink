import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";

process.env.NODE_ENV = "test";

import {
  parseCorsOrigins,
  parseTrustProxy,
  validateConfig,
} from "../server/config/env.js";
import {
  POST_CATEGORIES,
  escapeRegex,
  isValidCategoryName,
  isValidEmail,
  isValidExternalUrl,
  isValidHttpUrl,
  isValidImageUrl,
  isValidObjectId,
  isValidTag,
  normalizeCategory,
  normalizeEmail,
  normalizeTags,
  slugifyCategory,
  validateLength,
} from "../server/utils/validation.js";
import {
  toAuthUser,
  toCategoryResponse,
  toContactResponse,
  toPostResponse,
  toPublicUser,
  toSaveResponse,
} from "../server/utils/dto.js";
import { redactSensitiveData } from "../server/utils/logger.js";
import {
  mongoSanitize,
  sanitizeInPlace,
} from "../server/middlewares/sanitize.middleware.js";
import { createRateLimiter } from "../server/middlewares/rate-limit.middleware.js";
import {
  globalErrorHandler,
  notFoundHandler,
} from "../server/middlewares/error.middleware.js";
import { BadRequestError, ForbiddenError } from "../server/core/errors.js";

const createMockRes = () => {
  const headers = new Map();
  let statusCode = 200;
  let body = null;

  return {
    headers,
    get statusCode() {
      return statusCode;
    },
    get body() {
      return body;
    },
    setHeader(key, value) {
      headers.set(key.toLowerCase(), value);
    },
    status(code) {
      statusCode = code;
      return this;
    },
    json(payload) {
      body = payload;
      return this;
    },
  };
};

test("config validator accepts valid development config", () => {
  const result = validateConfig({
    NODE_ENV: "development",
    PORT: "5000",
    MONGO: "mongodb://localhost:27017/picture-pink",
    JWT_SECRET: "dev-secret-key",
  });

  assert.equal(result.success, true);
  assert.equal(result.config.port, 5000);
  assert.deepEqual(result.config.corsOrigins, ["http://localhost:5173"]);
});

test("config validator rejects weak JWT secret and wildcard CORS in production", () => {
  const result = validateConfig({
    NODE_ENV: "production",
    PORT: "5000",
    MONGO: "mongodb://prod-host:27017/picture-pink",
    JWT_SECRET: "secret",
    CORS_ORIGIN: "*",
  });

  assert.equal(result.success, false);
  assert.ok(result.errors.some((e) => e.includes("JWT_SECRET")));
  assert.ok(result.errors.some((e) => e.includes("CORS_ORIGIN")));
});

test("config validator accepts hardened production config", () => {
  const result = validateConfig({
    NODE_ENV: "production",
    PORT: "8080",
    MONGO: "mongodb://prod-host:27017/picture-pink",
    JWT_SECRET: "a-very-strong-production-secret-key-2026",
    CORS_ORIGIN: "https://picturepink.com, https://admin.picturepink.com",
    TRUST_PROXY: "2",
  });

  assert.equal(result.success, true);
  assert.deepEqual(result.config.corsOrigins, [
    "https://picturepink.com",
    "https://admin.picturepink.com",
  ]);
  assert.equal(result.config.trustProxy, 2);
});

test("parseCorsOrigins and parseTrustProxy handle edge values", () => {
  assert.equal(parseCorsOrigins("*"), "*");
  assert.equal(parseCorsOrigins(""), "*");
  assert.deepEqual(parseCorsOrigins("https://a.com, https://b.com"), [
    "https://a.com",
    "https://b.com",
  ]);
  assert.equal(parseTrustProxy("true"), true);
  assert.equal(parseTrustProxy("false"), false);
  assert.equal(parseTrustProxy("1"), 1);
  assert.equal(parseTrustProxy("loopback"), "loopback");
});

test("validation helpers validate emails, URLs, ObjectIds, lengths, and escape regex", () => {
  assert.equal(isValidEmail("User@Example.COM"), true);
  assert.equal(isValidEmail("not-an-email"), false);
  assert.equal(isValidEmail(null), false);
  assert.equal(normalizeEmail("  User@Example.COM  "), "user@example.com");

  const validId = new mongoose.Types.ObjectId().toString();
  assert.equal(isValidObjectId(validId), true);
  assert.equal(isValidObjectId("123456789012"), false); // 12-char string is NOT a valid 24-hex ObjectId
  assert.equal(isValidObjectId("invalid-id"), false);

  assert.equal(isValidHttpUrl("https://example.com/img.png"), true);
  assert.equal(isValidHttpUrl("javascript:alert(1)"), false);
  assert.equal(isValidHttpUrl("ftp://example.com/a.png"), false);
  assert.equal(isValidHttpUrl("http://localhost:5000/a.png"), false);
  assert.equal(isValidHttpUrl("http://127.0.0.1/a.png"), false);
  assert.equal(isValidHttpUrl(`https://example.com/${"a".repeat(2050)}`), false);
  assert.equal(
    isValidImageUrl("http://example.com/a.png", { NODE_ENV: "production" }),
    false
  );
  assert.equal(
    isValidImageUrl("https://firebasestorage.googleapis.com/a.png", {
      NODE_ENV: "production",
      ALLOWED_IMAGE_HOSTS: "firebasestorage.googleapis.com",
    }),
    true
  );
  assert.equal(
    isValidImageUrl("https://evil.example.com/a.png", {
      NODE_ENV: "production",
      ALLOWED_IMAGE_HOSTS: "firebasestorage.googleapis.com",
    }),
    false
  );

  assert.equal(escapeRegex("a+b.*(c)?$^"), "a\\+b\\.\\*\\(c\\)\\?\\$\\^");
  assert.equal(validateLength("  hi  ", { min: 2, max: 5 }), true);
  assert.equal(validateLength("   ", { min: 1, max: 5 }), false);
});

test("post taxonomy & attribution validators normalize tags, validate categories, and reject unsafe URLs", () => {
  assert.ok(POST_CATEGORIES.includes("Architecture"));
  assert.ok(POST_CATEGORIES.includes("Editorial"));
  assert.equal(normalizeCategory("architecture"), "Architecture");
  assert.equal(normalizeCategory("  Minimal  "), "Minimal");
  assert.equal(normalizeCategory("UnknownCategory"), "");

  assert.equal(isValidTag("golden-hour"), true);
  assert.equal(isValidTag("35mm"), true);
  assert.equal(isValidTag("Invalid Upper"), false);
  assert.equal(isValidTag("bad_tag!"), false);
  assert.equal(isValidTag("a".repeat(31)), false);

  // Deduplicates, strips leading #, lowercases, trims
  const okTags = normalizeTags([" #Pastel ", "Golden-Hour", "pastel", "  ", "35MM"]);
  assert.equal(okTags.valid, true);
  assert.deepEqual(okTags.tags, ["pastel", "golden-hour", "35mm"]);

  // Accepts comma-separated string
  const csvTags = normalizeTags("editorial, minimal, editorial");
  assert.equal(csvTags.valid, true);
  assert.deepEqual(csvTags.tags, ["editorial", "minimal"]);

  // Rejects > 8 tags
  const tooMany = normalizeTags(["t1", "t2", "t3", "t4", "t5", "t6", "t7", "t8", "t9"]);
  assert.equal(tooMany.valid, false);
  assert.match(tooMany.error, /at most 8/);

  // Rejects invalid characters
  const badChars = normalizeTags(["pastel", "not valid!"]);
  assert.equal(badChars.valid, false);

  // External link URL validation
  assert.equal(isValidExternalUrl("https://minapark.studio/work"), true);
  assert.equal(isValidExternalUrl("http://example.org/photo"), true);
  assert.equal(isValidExternalUrl("javascript:alert(1)"), false);
  assert.equal(isValidExternalUrl("data:text/html,<script>alert(1)</script>"), false);
  assert.equal(isValidExternalUrl("http://127.0.0.1:8080/internal"), false);
  assert.equal(isValidExternalUrl("http://localhost/admin"), false);
  assert.equal(isValidExternalUrl(`https://example.com/${"x".repeat(2040)}`), false);

  // Dynamic category name & slug helpers
  assert.equal(slugifyCategory("Street & Night Art!"), "street-night-art");
  assert.equal(isValidCategoryName("Street Photography"), true);
  assert.equal(isValidCategoryName("Film & 35mm"), true);
  assert.equal(isValidCategoryName("All"), false);
  assert.equal(isValidCategoryName("all"), false);
  assert.equal(isValidCategoryName("Bad<Script>"), false);
  assert.equal(isValidCategoryName("A".repeat(51)), false);

  const catDto = toCategoryResponse(
    { _id: "cat1", name: "Street Art", slug: "street-art", order: 2, isActive: true, __v: 0 },
    { postCount: 5 }
  );
  assert.equal("__v" in catDto, false);
  assert.equal(catDto.name, "Street Art");
  assert.equal(catDto.postCount, 5);
});

test("DTO mappers strip sensitive fields from users, posts, saves, and contacts", () => {
  const userDoc = {
    _id: "u1",
    name: "Alice",
    email: "alice@example.com",
    role: "User",
    profile_image: "https://example.com/a.png",
    password: "$2a$10$hashedpassword",
    token: "secret-jwt-token",
    __v: 0,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  };

  const pubUser = toPublicUser(userDoc);
  assert.equal("password" in pubUser, false);
  assert.equal("token" in pubUser, false);
  assert.equal("__v" in pubUser, false);
  assert.equal(pubUser.email, "alice@example.com");

  const authUser = toAuthUser(userDoc);
  assert.equal("password" in authUser, false);
  assert.equal(authUser.token, "secret-jwt-token");

  const postDto = toPostResponse({
    _id: "p1",
    user_id: userDoc,
    title: "Sunset",
    description: "Pink sky",
    status: "active",
    approve: "approved",
    image: "https://example.com/p.png",
    __v: 0,
  });
  assert.equal("password" in postDto.user_id, false);
  assert.equal("token" in postDto.user_id, false);
  assert.equal("__v" in postDto, false);
  // Backward-compatible defaults for legacy posts without new fields
  assert.equal(postDto.category, "Other");
  assert.deepEqual(postDto.tags, []);
  assert.equal(postDto.source_url, "");
  assert.equal(postDto.portfolio_url, "");
  assert.equal(postDto.credit, "");

  const richPostDto = toPostResponse({
    _id: "p2",
    user_id: userDoc,
    title: "Pastel Curves",
    description: "Warm light",
    category: "Architecture",
    tags: ["pastel", "minimal"],
    source_url: "https://unsplash.com/photos/123",
    portfolio_url: "https://alice.studio",
    credit: "Alice · Leica Q3",
    status: "active",
    approve: "approved",
    image: "https://example.com/p2.png",
  });
  assert.equal(richPostDto.category, "Architecture");
  assert.deepEqual(richPostDto.tags, ["pastel", "minimal"]);
  assert.equal(richPostDto.source_url, "https://unsplash.com/photos/123");
  assert.equal(richPostDto.portfolio_url, "https://alice.studio");
  assert.equal(richPostDto.credit, "Alice · Leica Q3");

  const saveDto = toSaveResponse({
    _id: "s1",
    user_id: userDoc,
    post_id: {
      _id: "p1",
      user_id: userDoc,
      title: "Sunset",
      description: "Pink sky",
      status: "active",
      approve: "approved",
      image: "https://example.com/p.png",
    },
    __v: 0,
  });
  assert.equal("password" in saveDto.user_id, false);
  assert.equal("token" in saveDto.user_id, false);
  assert.equal("password" in saveDto.post_id.user_id, false);
  assert.equal("token" in saveDto.post_id.user_id, false);

  const contactDto = toContactResponse({
    _id: "c1",
    name: "Bob",
    email: "bob@example.com",
    subject: "Hi",
    message: "Hello",
    __v: 0,
  });
  assert.equal("__v" in contactDto, false);
  assert.equal(contactDto.subject, "Hi");
});

test("redactSensitiveData recursively masks credentials and tokens", () => {
  const redacted = redactSensitiveData({
    email: "user@example.com",
    password: "plaintext-password",
    nested: {
      token: "jwt-123",
      api_key: "secret-key",
      safeField: "visible",
    },
  });

  assert.equal(redacted.email, "user@example.com");
  assert.equal(redacted.password, "[REDACTED]");
  assert.equal(redacted.nested.token, "[REDACTED]");
  assert.equal(redacted.nested.api_key, "[REDACTED]");
  assert.equal(redacted.nested.safeField, "visible");
});

test("mongoSanitize strips NoSQL operators, dotted keys, and prototype pollution keys", () => {
  const payload = {
    email: { $ne: "" },
    "user.role": "Admin",
    safe: "ok",
    items: [{ $gt: 0, title: "valid" }],
  };
  sanitizeInPlace(payload);

  assert.deepEqual(payload.email, {});
  assert.equal("user.role" in payload, false);
  assert.equal(payload.safe, "ok");
  assert.deepEqual(payload.items, [{ title: "valid" }]);

  const req = {
    body: { $where: "1==1", name: "Alice" },
    query: { "a.b": "1", page: "2" },
    params: { id: "123" },
  };
  let calledNext = false;
  mongoSanitize(req, {}, () => {
    calledNext = true;
  });
  assert.equal(calledNext, true);
  assert.deepEqual(req.body, { name: "Alice" });
  assert.deepEqual(req.query, { page: "2" });
});

test("rate limiter enforces limits and emits standard headers", () => {
  const limiter = createRateLimiter({
    windowMs: 60_000,
    max: 2,
    skip: () => false,
  });

  try {
    const req = { ip: "127.0.0.1" };
    let nextCount = 0;

    const res1 = createMockRes();
    limiter(req, res1, () => {
      nextCount += 1;
    });
    assert.equal(nextCount, 1);
    assert.equal(res1.headers.get("ratelimit-limit"), "2");
    assert.equal(res1.headers.get("ratelimit-remaining"), "1");

    const res2 = createMockRes();
    limiter(req, res2, () => {
      nextCount += 1;
    });
    assert.equal(nextCount, 2);
    assert.equal(res2.headers.get("ratelimit-remaining"), "0");

    const res3 = createMockRes();
    limiter(req, res3, () => {
      nextCount += 1;
    });
    assert.equal(nextCount, 2);
    assert.equal(res3.statusCode, 429);
    assert.equal(res3.body.success, false);
    assert.equal(res3.body.errorCode, "RATE_LIMIT_EXCEEDED");
    assert.ok(res3.headers.get("retry-after"));
  } finally {
    limiter.stop();
  }
});

test("globalErrorHandler formats operational, Mongoose, JSON, and production errors safely", () => {
  const req = { method: "POST", originalUrl: "/api/test" };

  // AppError
  const res1 = createMockRes();
  globalErrorHandler(new ForbiddenError("Nope"), req, res1, () => {});
  assert.equal(res1.statusCode, 403);
  assert.equal(res1.body.errorCode, "FORBIDDEN");

  // Mongo duplicate key (11000)
  const res2 = createMockRes();
  globalErrorHandler({ code: 11000, keyValue: { email: "a@b.com" } }, req, res2, () => {});
  assert.equal(res2.statusCode, 409);
  assert.equal(res2.body.errorCode, "CONFLICT");

  // Mongoose ValidationError
  const res3 = createMockRes();
  globalErrorHandler(
    { name: "ValidationError", errors: { title: { message: "Title is required" } } },
    req,
    res3,
    () => {}
  );
  assert.equal(res3.statusCode, 400);
  assert.equal(res3.body.errorCode, "VALIDATION_ERROR");

  // Malformed JSON SyntaxError
  const jsonErr = new SyntaxError("Unexpected token");
  jsonErr.status = 400;
  jsonErr.body = "{bad";
  const res4 = createMockRes();
  globalErrorHandler(jsonErr, req, res4, () => {});
  assert.equal(res4.statusCode, 400);
  assert.equal(res4.body.errorCode, "INVALID_JSON");

  // Production redaction for unexpected 500 errors
  const prevEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = "production";
  try {
    const res5 = createMockRes();
    globalErrorHandler(new Error("Database credentials leaked"), req, res5, () => {});
    assert.equal(res5.statusCode, 500);
    assert.equal(res5.body.message, "Internal Server Error");
    assert.equal(res5.body.error, null);
  } finally {
    process.env.NODE_ENV = prevEnv;
  }

  // 404 handler
  const res6 = createMockRes();
  notFoundHandler({ method: "GET", originalUrl: "/api/unknown?secret=1" }, res6);
  assert.equal(res6.statusCode, 404);
  assert.equal(res6.body.message, "Route not found: GET /api/unknown");
  assert.equal(res6.body.errorCode, "ROUTE_NOT_FOUND");

  // BadRequestError
  const res7 = createMockRes();
  globalErrorHandler(new BadRequestError("Missing field"), req, res7, () => {});
  assert.equal(res7.statusCode, 400);
  assert.equal(res7.body.message, "Missing field");
});
