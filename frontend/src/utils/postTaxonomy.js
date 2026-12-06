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
export const TAG_PATTERN = /^[a-z0-9-]{1,30}$/;

/**
 * Normalizes raw user tag input into a lowercase slug candidate.
 * Strips leading '#' symbols and turns inner whitespace into hyphens.
 */
export const normalizeTagInput = (raw) => {
  if (typeof raw !== "string") return "";
  return raw
    .trim()
    .replace(/^#+/, "")
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
};

export const isValidTag = (tag) =>
  typeof tag === "string" && TAG_PATTERN.test(tag);

/**
 * Adds one or more comma-separated tags into an existing tag list.
 * Enforces lowercase [a-z0-9-], deduplication, and max 8 tags per post.
 */
export const addTagToList = (existingTags, rawInput) => {
  const current = Array.isArray(existingTags) ? [...existingTags] : [];
  if (typeof rawInput !== "string" || !rawInput.trim()) {
    return { tags: current, added: false, error: "" };
  }

  const parts = rawInput.split(",");
  const next = [...current];
  let addedAny = false;

  for (const part of parts) {
    const cleaned = normalizeTagInput(part);
    if (!cleaned) continue;

    if (!isValidTag(cleaned)) {
      return {
        tags: current,
        added: false,
        error: `Tags must be 1–${MAX_TAG_LENGTH} chars using letters, numbers, and hyphens.`,
      };
    }

    if (next.includes(cleaned)) {
      continue;
    }

    if (next.length >= MAX_POST_TAGS) {
      return {
        tags: next,
        added: addedAny,
        error: `You can add up to ${MAX_POST_TAGS} tags per post.`,
      };
    }

    next.push(cleaned);
    addedAny = true;
  }

  return { tags: next, added: addedAny, error: "" };
};

export const removeTagFromList = (existingTags, tagToRemove) => {
  const current = Array.isArray(existingTags) ? existingTags : [];
  return current.filter((tag) => tag !== tagToRemove);
};

/**
 * Validates that an external link uses a safe HTTP(S) protocol before rendering.
 */
export const isSafeExternalUrl = (value) => {
  if (typeof value !== "string" || !value.trim()) return false;
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
};
