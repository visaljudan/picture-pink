import crypto from "node:crypto";
import swaggerUi from "swagger-ui-express";
import { buildOpenApiSpec } from "./openapi.js";

const timingSafeEqualString = (a, b) => {
  const bufA = Buffer.from(String(a), "utf8");
  const bufB = Buffer.from(String(b), "utf8");
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
};

/**
 * Optional Basic Auth guard for Swagger endpoints.
 * Activated automatically whenever both SWAGGER_USER and SWAGGER_PASS are set.
 */
export const createSwaggerAuthMiddleware = (env = process.env) => {
  return (req, res, next) => {
    const expectedUser = (env.SWAGGER_USER || "").trim();
    const expectedPass = (env.SWAGGER_PASS || "").trim();

    if (!expectedUser || !expectedPass) {
      return next();
    }

    const header = req.headers.authorization || "";
    if (!header.startsWith("Basic ")) {
      res.setHeader("WWW-Authenticate", 'Basic realm="Picture Pink API Docs"');
      return res.status(401).send("Authentication required to view API documentation.");
    }

    const decoded = Buffer.from(header.slice(6), "base64").toString("utf8");
    const separator = decoded.indexOf(":");
    const providedUser = separator >= 0 ? decoded.slice(0, separator) : "";
    const providedPass = separator >= 0 ? decoded.slice(separator + 1) : "";

    if (
      !timingSafeEqualString(providedUser, expectedUser) ||
      !timingSafeEqualString(providedPass, expectedPass)
    ) {
      res.setHeader("WWW-Authenticate", 'Basic realm="Picture Pink API Docs"');
      return res.status(401).send("Invalid credentials.");
    }

    return next();
  };
};

const resolveRequestBaseUrl = (req) => {
  if (process.env.PUBLIC_API_URL) {
    return process.env.PUBLIC_API_URL;
  }
  const host = req.get("host");
  if (!host) return "";
  const forwardedProto = req.headers["x-forwarded-proto"];
  const proto =
    typeof forwardedProto === "string"
      ? forwardedProto.split(",")[0].trim()
      : req.protocol || "http";
  return `${proto}://${host}`;
};

const SWAGGER_CDN_BASE = "https://cdn.jsdelivr.net/npm/swagger-ui-dist@5.17.14";

const swaggerUiOptions = {
  explorer: false,
  customSiteTitle: "Picture Pink API | Swagger UI",
  ...(process.env.VERCEL
    ? {
        customCssUrl: `${SWAGGER_CDN_BASE}/swagger-ui.css`,
        customJs: [
          `${SWAGGER_CDN_BASE}/swagger-ui-bundle.js`,
          `${SWAGGER_CDN_BASE}/swagger-ui-standalone-preset.js`,
        ],
      }
    : {}),
  customCss: `
    .swagger-ui .topbar {
      background: linear-gradient(135deg, #0b0b0f 0%, #1c1018 65%, #3b0d24 100%);
      border-bottom: 1px solid rgba(244, 63, 94, 0.35);
      padding: 12px 0;
    }
    .swagger-ui .topbar .download-url-wrapper { display: none; }
    .swagger-ui .topbar-wrapper a span { display: none; }
    .swagger-ui .topbar-wrapper a::after {
      content: "Picture Pink API";
      color: #ffffff;
      font-weight: 700;
      font-size: 16px;
      letter-spacing: -0.02em;
    }
    .swagger-ui .btn.authorize {
      color: #f43f5e;
      border-color: #f43f5e;
    }
    .swagger-ui .btn.authorize svg { fill: #f43f5e; }
  `,
  swaggerOptions: {
    url: "/api-docs-json",
    persistAuthorization: true,
    filter: true,
    docExpansion: "list",
    tryItOutEnabled: true,
    displayRequestDuration: true,
    responseInterceptor: (response) => {
      try {
        const url = response.url || "";
        if (
          response.ok &&
          (url.includes("/api/auth/signin") || url.includes("/api/auth/signup"))
        ) {
          const body = response.body || response.obj;
          const token = body?.data?.token;
          if (token && globalThis.ui) {
            globalThis.ui.preauthorizeApiKey("bearerAuth", token);
          }
        }
      } catch {
        // Ignore auto-auth errors in browser console
      }
      return response;
    },
  },
  customJsStr: `
    (function () {
      var orig = window.SwaggerUIBundle;
      if (orig) {
        window.SwaggerUIBundle = function (options) {
          var ui = orig(options);
          window.ui = ui;
          return ui;
        };
      }
    })();
  `,
};

/**
 * Registers Swagger UI (/api-docs) and OpenAPI JSON (/api-docs-json) on an Express app.
 */
export const registerSwagger = (app) => {
  const authGuard = createSwaggerAuthMiddleware(process.env);

  app.get("/api-docs-json", authGuard, (req, res) => {
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
    res.setHeader("Pragma", "no-cache");
    const spec = buildOpenApiSpec(resolveRequestBaseUrl(req));
    return res.status(200).json(spec);
  });

  app.use(
    "/api-docs",
    authGuard,
    (_req, res, next) => {
      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
      next();
    },
    swaggerUi.serve,
    swaggerUi.setup(null, swaggerUiOptions)
  );
};
