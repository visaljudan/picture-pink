import mongoose from "mongoose";

export const validEmailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const POST_STATUSES = Object.freeze(["active", "inactive"]);
export const POST_APPROVALS = Object.freeze(["approved", "unapproved", "pending"]);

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

export const isValidHttpUrl = (value) => {
  if (!isNonEmptyString(value)) return false;
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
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
