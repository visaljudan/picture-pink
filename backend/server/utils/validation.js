import mongoose from "mongoose";

export const validEmailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const POST_STATUSES = Object.freeze(["active", "inactive"]);
export const POST_APPROVALS = Object.freeze(["approved", "unapproved", "pending"]);
export const POST_CATEGORIES = Object.freeze([
  "Photography",
  "Editorial",
  "Architecture",
  "Nature",
  "Minimal",
  "Illustration",
  "Portrait",
  "Other",
]);
export const MAX_POST_TAGS = 8;
export const MAX_TAG_LENGTH = 30;
export const MAX_CREDIT_LENGTH = 120;
export const MAX_CATEGORY_NAME_LENGTH = 50;
export const MAX_CATEGORY_DESCRIPTION_LENGTH = 200;
export const TAG_PATTERN = /^[a-z0-9-]{1,30}$/;
export const CATEGORY_NAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9 &/'-]{0,49}$/;
export const MAX_URL_LENGTH = 2048;

const PRIVATE_IP_PATTERNS = [
  /^localhost$/i,
  /^127\./,
  /^10\./,
  /^192\.168\./,
  /^169\.254\./,
  /^172\.(1[6-9]|2\d|3[0-1])\./,
  /^0\.0\.0\.0$/,
  /^\[?::1\]?$/,
];

export const isNonEmptyString = (value) =>
  typeof value === "string" && value.trim().length > 0;

export const normalizeString = (value) =>
  typeof value === "string" ? value.trim() : "";

export const normalizeEmail = (email) =>
  typeof email === "string" ? email.trim().toLowerCase() : "";

export const isValidEmail = (email) => {
  const normalized = normalizeEmail(email);
  if (!normalized || normalized.length > 254) {
    return false;
  }
  return validEmailPattern.test(normalized);
};

export const isValidObjectId = (id) =>
  typeof id === "string"
    ? mongoose.isValidObjectId(id) && new mongoose.Types.ObjectId(id).toString() === id
    : mongoose.isValidObjectId(id);

export const isPrivateHost = (hostname) => {
  const lower = String(hostname || "").trim().toLowerCase();
  if (!lower) return true;
  return PRIVATE_IP_PATTERNS.some((pattern) => pattern.test(lower));
};

export const getAllowedImageHosts = (env = process.env) => {
  const raw = (env.ALLOWED_IMAGE_HOSTS || "").trim();
  if (!raw) return [];
  return raw
    .split(",")
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean);
};

export const isValidHttpUrl = (value, { requireHttps = false, allowedHosts = [] } = {}) => {
  if (!isNonEmptyString(value)) return false;
  const trimmed = value.trim();
  if (trimmed.length > MAX_URL_LENGTH) return false;

  try {
    const parsed = new URL(trimmed);
    const protocolOk = requireHttps
      ? parsed.protocol === "https:"
      : parsed.protocol === "http:" || parsed.protocol === "https:";
    if (!protocolOk) return false;

    const hostname = parsed.hostname.toLowerCase();
    if (isPrivateHost(hostname)) return false;

    if (allowedHosts.length > 0) {
      const matched = allowedHosts.some(
        (allowed) => hostname === allowed || hostname.endsWith(`.${allowed}`)
      );
      if (!matched) return false;
    }

    return true;
  } catch {
    return false;
  }
};

export const isValidImageUrl = (value, env = process.env) =>
  isValidHttpUrl(value, {
    requireHttps: env.NODE_ENV === "production",
    allowedHosts: getAllowedImageHosts(env),
  });

export const isValidExternalUrl = (value) =>
  isValidHttpUrl(value, {
    requireHttps: false,
    allowedHosts: [],
  });

export const normalizeCategory = (value) => {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  if (!trimmed) return "";
  const matched = POST_CATEGORIES.find(
    (cat) => cat.toLowerCase() === trimmed.toLowerCase()
  );
  return matched || "";
};

export const slugifyCategory = (value) => {
  if (typeof value !== "string") return "";
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
};

export const isValidCategoryName = (value) => {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (trimmed.length < 1 || trimmed.length > MAX_CATEGORY_NAME_LENGTH) {
    return false;
  }
  if (trimmed.toLowerCase() === "all") return false;
  return CATEGORY_NAME_PATTERN.test(trimmed);
};

export const isValidTag = (tag) =>
  typeof tag === "string" && TAG_PATTERN.test(tag);

export const normalizeTags = (input) => {
  if (input === undefined || input === null) {
    return { valid: true, tags: [] };
  }

  let rawItems;
  if (Array.isArray(input)) {
    rawItems = input;
  } else if (typeof input === "string") {
    rawItems = input.trim() ? input.split(",") : [];
  } else {
    return {
      valid: false,
      tags: [],
      error: "Tags must be an array of strings.",
    };
  }

  const seen = new Set();
  const normalized = [];

  for (const item of rawItems) {
    if (typeof item !== "string") {
      return {
        valid: false,
        tags: [],
        error: "Each tag must be a string.",
      };
    }

    const cleaned = item.trim().replace(/^#+/, "").toLowerCase();
    if (!cleaned) continue;

    if (!isValidTag(cleaned)) {
      return {
        valid: false,
        tags: [],
        error: `Invalid tag "${item.trim()}". Tags must be 1-${MAX_TAG_LENGTH} characters using only lowercase letters, numbers, and hyphens.`,
      };
    }

    if (!seen.has(cleaned)) {
      seen.add(cleaned);
      normalized.push(cleaned);
    }
  }

  if (normalized.length > MAX_POST_TAGS) {
    return {
      valid: false,
      tags: [],
      error: `A post can have at most ${MAX_POST_TAGS} tags.`,
    };
  }

  return { valid: true, tags: normalized };
};

/**
 * Escapes special regex metacharacters to prevent ReDoS / regex injection.
 */
export const escapeRegex = (value) =>
  String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const validateLength = (value, { min = 1, max = 1000 } = {}) => {
  if (typeof value !== "string") return false;
  const len = value.trim().length;
  return len >= min && len <= max;
};
