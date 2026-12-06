const DEFAULT_DEVELOPER_NAME = "Visal Ou";
const DEFAULT_DEVELOPER_URL = "https://vsl-portfolio.vercel.app";

/**
 * Normalizes a portfolio URL to a safe http(s) URL, automatically adding https://
 * when a bare domain (e.g. "vsl-portfolio.vercel.app") is provided.
 */
export const normalizeExternalUrl = (rawUrl, fallback = DEFAULT_DEVELOPER_URL) => {
  const value = typeof rawUrl === "string" ? rawUrl.trim() : "";
  if (!value) return fallback;

  const candidate = /^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(value)
    ? value
    : `https://${value}`;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString().replace(/\/$/, "");
    }
  } catch {
    // Fall through to safe default
  }
  return fallback;
};

/**
 * Reads dynamic developer credit configuration from environment variables
 * (REACT_APP_DEVELOPER_NAME and REACT_APP_DEVELOPER_URL) with safe defaults.
 */
export const getDeveloperCredit = (env = import.meta.env || {}) => {
  const name =
    typeof env.REACT_APP_DEVELOPER_NAME === "string" &&
    env.REACT_APP_DEVELOPER_NAME.trim()
      ? env.REACT_APP_DEVELOPER_NAME.trim()
      : DEFAULT_DEVELOPER_NAME;

  const url = normalizeExternalUrl(
    env.REACT_APP_DEVELOPER_URL,
    DEFAULT_DEVELOPER_URL
  );

  return { name, url };
};

export const developerCredit = getDeveloperCredit();
