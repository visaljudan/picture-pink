import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { Duplex } from "node:stream";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "swagger-test-secret-key-2026";

import { createApp } from "../server/app.js";
import vercelHandler from "../api/index.js";
import { buildOpenApiSpec } from "../server/docs/openapi.js";
import { createSwaggerAuthMiddleware } from "../server/docs/swagger.js";

const requestRaw = (httpServer, { method = "GET", path = "/", headers = {} } = {}) =>
  new Promise((resolve, reject) => {
    const chunks = [];
    const reqHeaders = {
      Host: "domain-backend.com",
      Connection: "close",
      ...headers,
    };

    const rawReq = Buffer.from(
      [
        `${method} ${path} HTTP/1.1`,
        ...Object.entries(reqHeaders).map(([k, v]) => `${k}: ${v}`),
        "",
        "",
      ].join("\r\n"),
      "utf8"
    );

    let pushed = false;
    const socket = new Duplex({
      read() {
        if (!pushed) {
          pushed = true;
          this.push(rawReq);
        }
      },
      write(chunk, _enc, cb) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        cb();
      },
      final(cb) {
        cb();
      },
    });

    socket.remoteAddress = "127.0.0.1";
    socket.remotePort = 54322;
    socket.setTimeout = () => socket;
    socket.setNoDelay = () => socket;
    socket.setKeepAlive = () => socket;

    socket.on("error", reject);
    socket.on("finish", () => {
      const raw = Buffer.concat(chunks).toString("utf8");
      const sep = raw.indexOf("\r\n\r\n");
      if (sep === -1) return reject(new Error("Malformed HTTP response"));

      const head = raw.slice(0, sep);
      let body = raw.slice(sep + 4);
      const [statusLine, ...headerLines] = head.split("\r\n");
      const status = Number.parseInt(statusLine.split(" ")[1], 10);

      const headerMap = new Map();
      for (const line of headerLines) {
        const idx = line.indexOf(":");
        if (idx !== -1) {
          headerMap.set(line.slice(0, idx).trim().toLowerCase(), line.slice(idx + 1).trim());
        }
      }

      if (headerMap.get("transfer-encoding") === "chunked") {
        let cursor = 0;
        let out = "";
        while (cursor < body.length) {
          const end = body.indexOf("\r\n", cursor);
          if (end === -1) break;
          const size = Number.parseInt(body.slice(cursor, end).trim(), 16);
          if (!size) break;
          out += body.slice(end + 2, end + 2 + size);
          cursor = end + 2 + size + 2;
        }
        body = out;
      }

      resolve({
        status,
        headers: headerMap,
        text: body,
      });
    });

    httpServer.emit("connection", socket);
  });

test("GET / serves the HTML landing page linking to Swagger UI", async () => {
  const server = createServer(createApp({ nodeEnv: "test", corsOrigins: "*" }));
  const res = await requestRaw(server, { path: "/" });

  assert.equal(res.status, 200);
  assert.ok((res.headers.get("content-type") || "").includes("text/html"));
  assert.ok(res.text.includes("Picture Pink"));
  assert.ok(res.text.includes('href="/api-docs"'));
  assert.ok(res.text.includes('href="/api-docs-json"'));
  assert.ok(res.text.includes('href="/health"'));
});

test("GET /api-docs-json returns OpenAPI 3.0.3 spec with dynamic server URL and all endpoints", async () => {
  const server = createServer(createApp({ nodeEnv: "test", corsOrigins: "*" }));
  const res = await requestRaw(server, {
    path: "/api-docs-json",
    headers: {
      Host: "domain-backend.com",
      "X-Forwarded-Proto": "https",
    },
  });

  assert.equal(res.status, 200);
  const spec = JSON.parse(res.text);

  assert.equal(spec.openapi, "3.0.3");
  assert.equal(spec.info.title, "Picture Pink API");
  assert.equal(spec.servers[0].url, "https://domain-backend.com");
  assert.ok(spec.components.securitySchemes.bearerAuth);

  const expectedPaths = [
    "/health",
    "/health/liveness",
    "/health/readiness",
    "/api/auth/signup",
    "/api/auth/signin",
    "/api/auth/signout",
    "/api/users",
    "/api/users/{id}",
    "/api/posts",
    "/api/posts/meta",
    "/api/posts/user/{user_id}",
    "/api/posts/{id}",
    "/api/posts/{id}/restore",
    "/api/categories",
    "/api/categories/{id}",
    "/api/saves",
    "/api/saves/user/{user_id}",
    "/api/contacts",
    "/api/contacts/{id}",
  ];

  for (const p of expectedPaths) {
    assert.ok(spec.paths[p], `Expected OpenAPI path "${p}" to be documented`);
  }

  // Verify Post taxonomy & attribution schema fields and query parameters
  const postProps = spec.components.schemas.Post.properties;
  for (const field of ["category", "tags", "source_url", "portfolio_url", "credit"]) {
    assert.ok(postProps[field], `Expected Post schema to document "${field}"`);
  }
  const listParamNames = spec.paths["/api/posts"].get.parameters.map((p) => p.name);
  assert.ok(listParamNames.includes("category"));
  assert.ok(listParamNames.includes("tag"));
  assert.ok(spec.components.schemas.Category);
});

test("GET /api-docs/ serves interactive Swagger UI HTML", async () => {
  const server = createServer(createApp({ nodeEnv: "test", corsOrigins: "*" }));
  const res = await requestRaw(server, { path: "/api-docs/" });

  assert.equal(res.status, 200);
  assert.ok((res.headers.get("content-type") || "").includes("text/html"));
  assert.ok(res.text.includes("Picture Pink API | Swagger UI"));
  assert.ok(res.text.includes("swagger-ui"));
});

test("createSwaggerAuthMiddleware protects docs when SWAGGER_USER and SWAGGER_PASS are set", () => {
  const guard = createSwaggerAuthMiddleware({
    SWAGGER_USER: "docsadmin",
    SWAGGER_PASS: "s3cur3-pass",
  });

  const makeRes = () => {
    const headers = new Map();
    let statusCode = 200;
    let body = "";
    return {
      headers,
      get statusCode() {
        return statusCode;
      },
      get body() {
        return body;
      },
      setHeader(k, v) {
        headers.set(k.toLowerCase(), v);
      },
      status(c) {
        statusCode = c;
        return this;
      },
      send(b) {
        body = b;
        return this;
      },
    };
  };

  // Missing auth -> 401
  let nextCalls = 0;
  const res1 = makeRes();
  guard({ headers: {} }, res1, () => {
    nextCalls += 1;
  });
  assert.equal(res1.statusCode, 401);
  assert.equal(nextCalls, 0);

  // Wrong password -> 401
  const wrongHeader = `Basic ${Buffer.from("docsadmin:wrong").toString("base64")}`;
  const res2 = makeRes();
  guard({ headers: { authorization: wrongHeader } }, res2, () => {
    nextCalls += 1;
  });
  assert.equal(res2.statusCode, 401);
  assert.equal(nextCalls, 0);

  // Valid credentials -> next()
  const okHeader = `Basic ${Buffer.from("docsadmin:s3cur3-pass").toString("base64")}`;
  const res3 = makeRes();
  guard({ headers: { authorization: okHeader } }, res3, () => {
    nextCalls += 1;
  });
  assert.equal(nextCalls, 1);

  // Spec builder fallback works without baseUrl
  const fallbackSpec = buildOpenApiSpec();
  assert.ok(fallbackSpec.servers[0].url.startsWith("http"));
});

test("Vercel serverless handler (api/index.js) serves /, /health/liveness, and /api-docs-json", async () => {
  const server = createServer((req, res) => void vercelHandler(req, res));

  const rootRes = await requestRaw(server, { path: "/" });
  assert.equal(rootRes.status, 200);
  assert.ok(rootRes.text.includes("Picture Pink"));

  const liveRes = await requestRaw(server, { path: "/health/liveness" });
  assert.equal(liveRes.status, 200);
  assert.equal(JSON.parse(liveRes.text).success, true);

  const docsRes = await requestRaw(server, { path: "/api-docs-json" });
  assert.equal(docsRes.status, 200);
  assert.equal(JSON.parse(docsRes.text).openapi, "3.0.3");
});
