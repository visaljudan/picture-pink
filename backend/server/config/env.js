import dotenv from "dotenv";

dotenv.config();

const WEAK_JWT_SECRETS = new Set([
  "secret",
  "changeme",
  "password",
  "jwt_secret",
  "super-secret-key-fallback",
  "your-super-secret-signature-here",
]);

const ALLOWED_NODE_ENVS = new Set(["development", "production", "test"]);

const parsePositiveInt = (value, fallback, { min = 1, max = Number.MAX_SAFE_INTEGER } = {}) => {
  if (value === undefined || value === null || value === "") return fallback;
  const parsed = Number.parseInt(String(value), 10);
  if (Number.isNaN(parsed) || parsed < min || parsed > max) {
    return null;
  }
  return parsed;
};

export const parseCorsOrigins = (rawOrigin) => {
  const value = (rawOrigin || "").trim();
  if (!value || value === "*") {
    return "*";
  }
  const origins = value
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  return origins.length > 0 ? origins : "*";
};

export const parseAllowedHosts = (rawHosts) => {
  const value = (rawHosts || "").trim();
  if (!value) return [];
  return value
    .split(",")
    .map((host) => host.trim().toLowerCase())
    .filter(Boolean);
};

export const parseTrustProxy = (rawValue) => {
  if (rawValue === undefined || rawValue === null || rawValue === "") return 1;
  const str = String(rawValue).trim();
  if (str === "true") return true;
  if (str === "false") return false;
  if (/^\d+$/.test(str)) return Number.parseInt(str, 10);
  return str;
};

/**
 * Validates environment variables and returns a normalized configuration object.
 */
export const validateConfig = (env = process.env) => {
  const errors = [];

  const nodeEnv = (env.NODE_ENV || "development").trim();
  if (!ALLOWED_NODE_ENVS.has(nodeEnv)) {
    errors.push(`NODE_ENV must be one of development, production, test (got "${nodeEnv}")`);
  }

  const isProduction = nodeEnv === "production";
  const isTest = nodeEnv === "test";

  const port = parsePositiveInt(env.PORT, 5000, { min: 1, max: 65535 });
  if (port === null) {
    errors.push("PORT must be an integer between 1 and 65535");
  }

  const mongoUri = (env.MONGO || env.MONGO_URI || "").trim();
  if (!mongoUri && !isTest) {
    errors.push("MONGO (or MONGO_URI) connection string is required");
  }

  const jwtSecret = (env.JWT_SECRET || "").trim();
  if (!jwtSecret) {
    errors.push("JWT_SECRET is required");
  } else if (isProduction && jwtSecret.length < 16) {
    errors.push("JWT_SECRET must be at least 16 characters long in production");
  } else if (isProduction && WEAK_JWT_SECRETS.has(jwtSecret.toLowerCase())) {
    errors.push("JWT_SECRET cannot use a weak/default placeholder value in production");
  }

  const jwtExpiresIn = (env.JWT_EXPIRES_IN || "7d").trim();

  const rawCorsOrigin =
    env.CORS_ORIGIN || env.ALLOWED_ORIGINS || (isProduction ? "" : "http://localhost:5173");
  const corsOrigins = parseCorsOrigins(rawCorsOrigin);

  if (isProduction && (rawCorsOrigin.trim() === "" || corsOrigins === "*")) {
    errors.push(
      'CORS_ORIGIN must explicitly list allowed origins in production (wildcard "*" is disallowed)'
    );
  }

  const rateLimitWindowMs = parsePositiveInt(env.RATE_LIMIT_WINDOW_MS, 15 * 60 * 1000, {
    min: 1000,
    max: 24 * 60 * 60 * 1000,
  });
  if (rateLimitWindowMs === null) {
    errors.push("RATE_LIMIT_WINDOW_MS must be a valid positive integer in milliseconds");
  }

  const rateLimitMax = parsePositiveInt(env.RATE_LIMIT_MAX, 300, { min: 1, max: 100000 });
  if (rateLimitMax === null) {
    errors.push("RATE_LIMIT_MAX must be a positive integer");
  }

  const rateLimitAuthMax = parsePositiveInt(env.RATE_LIMIT_AUTH_MAX, 20, { min: 1, max: 10000 });
  if (rateLimitAuthMax === null) {
    errors.push("RATE_LIMIT_AUTH_MAX must be a positive integer");
  }

  const rateLimitContactMax = parsePositiveInt(env.RATE_LIMIT_CONTACT_MAX, 10, {
    min: 1,
    max: 10000,
  });
  if (rateLimitContactMax === null) {
    errors.push("RATE_LIMIT_CONTACT_MAX must be a positive integer");
  }

  const shutdownDrainDelayMs = parsePositiveInt(env.SHUTDOWN_DRAIN_DELAY_MS, 0, {
    min: 0,
    max: 30000,
  });
  if (shutdownDrainDelayMs === null) {
    errors.push("SHUTDOWN_DRAIN_DELAY_MS must be an integer between 0 and 30000");
  }

  if (errors.length > 0) {
    return { success: false, errors, config: null };
  }

  return {
    success: true,
    errors: [],
    config: {
      nodeEnv,
      isProduction,
      isTest,
      port,
      mongoUri,
      jwtSecret,
      jwtExpiresIn,
      corsOrigins,
      allowedImageHosts: parseAllowedHosts(env.ALLOWED_IMAGE_HOSTS),
      trustProxy: parseTrustProxy(env.TRUST_PROXY),
      bodyLimit: (env.BODY_LIMIT || "1mb").trim(),
      rateLimitWindowMs,
      rateLimitMax,
      rateLimitAuthMax,
      rateLimitContactMax,
      shutdownDrainDelayMs,
    },
  };
};

let runtimeState = {
  shuttingDown: false,
};

export const isAppShuttingDown = () => runtimeState.shuttingDown;

export const setAppShuttingDown = (value) => {
  runtimeState.shuttingDown = Boolean(value);
};
