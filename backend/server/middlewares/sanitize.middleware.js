const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/**
 * Recursively sanitizes objects in-place by removing keys starting with '$',
 * containing '.', or matching prototype-pollution vectors.
 * Modeled after vsl-tempora sanitize.middleware.ts.
 */
export const sanitizeInPlace = (obj) => {
  if (!obj || typeof obj !== "object") {
    return;
  }

  if (Array.isArray(obj)) {
    for (let i = 0; i < obj.length; i += 1) {
      if (obj[i] && typeof obj[i] === "object") {
        sanitizeInPlace(obj[i]);
      }
    }
    return;
  }

  for (const key of Object.keys(obj)) {
    if (key.startsWith("$") || key.includes(".") || DANGEROUS_KEYS.has(key)) {
      delete obj[key];
    } else {
      sanitizeInPlace(obj[key]);
    }
  }
};

export const mongoSanitize = (req, _res, next) => {
  if (req.query) sanitizeInPlace(req.query);
  if (req.params) sanitizeInPlace(req.params);
  if (req.body) sanitizeInPlace(req.body);
  next();
};
