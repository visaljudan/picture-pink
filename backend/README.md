# Picture Pink Backend

REST + Socket.IO backend for **Picture Pink** (Node.js ESM, Express 4, Mongoose 8, Socket.IO 4).

## Architecture Overview

```text
server/
├── index.js                # Config boot, MongoDB pool connect, HTTP + Socket.IO server, graceful shutdown
├── app.js                  # Pure Express application factory (testable without port binding)
├── source.js               # Role constants (User, Admin)
├── config/
│   └── env.js              # Environment validation & runtime shutdown state
├── core/
│   ├── context.js          # AsyncLocalStorage request context (traceId, actorId, ipAddress)
│   ├── errors.js           # Operational AppError hierarchy
│   └── socket.js           # Socket.IO initialization, getter, and clean shutdown
├── docs/
│   ├── openapi.js          # OpenAPI 3.0.3 specification builder
│   └── swagger.js          # Swagger UI (/api-docs) & OpenAPI JSON (/api-docs-json) middleware
├── views/
│   └── index.html          # Branded HTML API Gateway landing page served at GET /
├── middlewares/
│   ├── error.middleware.js     # Global error handler & JSON 404 handler
│   ├── rate-limit.middleware.js# Configurable API, auth, and contact rate limiters
│   ├── sanitize.middleware.js  # In-place NoSQL ($) & prototype-pollution sanitizer
│   ├── security.middleware.js  # Security response headers
│   └── tracing.middleware.js   # X-Trace-Id injection & structured request lifecycle logging
├── models/                 # Mongoose schemas with indexes & sensitive-field redaction
├── seeds/                  # Curated idempotent seed data & seeding service
├── scripts/                # CLI scripts (database seeding)
├── services/               # Domain business logic, validation, authorization, cascading deletes, socket emits
├── controllers/            # Thin HTTP adapters delegating to services
├── routes/                 # Route wiring + /health probes
└── utils/
    ├── asyncHandler.js     # Async Express error forwarding wrapper
    ├── dto.js              # Outbound DTO mappers (strips password, token, __v)
    ├── logger.js           # Structured logger with deep credential redaction
    ├── response.js         # Standardized { success, statusCode, message, data/error } helpers
    ├── socketioFunctions.js# Sanitized real-time event emitters
    ├── validation.js       # Input validation, normalization, and regex escaping
    └── verify.js           # JWT auth, optionalAuth, admin, and ownership guards
```

## Setup & Scripts

1. Copy `.env.example` to `.env` and fill in `MONGO` and `JWT_SECRET`.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Run locally:
   ```bash
   npm run dev
   ```
4. Run production server:
   ```bash
   npm start
   ```
5. Run automated tests:
   ```bash
   npm test
   ```
6. Seed demo data (idempotent — safe to re-run):
   ```bash
   npm run seed         # Seed users, posts, saves, and contacts
   npm run seed:users   # Seed users only
   npm run seed:reset   # Wipe & re-seed (blocked in NODE_ENV=production)
   ```
   Default demo accounts: `admin@picturepink.com` (`Admin@123`) and `mina@picturepink.com` (`User@123`).

## Endpoints

- **Gateway & Docs**: `GET /` (HTML Gateway landing page), `GET /api-docs` (Swagger UI), `GET /api-docs-json` (OpenAPI 3.0.3 JSON)
- **Health**: `GET /health`, `GET /health/liveness`, `GET /health/readiness`
- **Auth**: `POST /api/auth/signup`, `POST /api/auth/signin`, `POST /api/auth/signout`
- **Users**: `GET /api/users`, `GET /api/users/:id`, `PUT /api/users/:id` (self/admin), `DELETE /api/users/:id` (admin)
- **Posts**: `GET /api/posts`, `GET /api/posts/user/:user_id` (optionalAuth: owner/admin sees all, public sees approved+active), `POST /api/posts` (auth), `PUT /api/posts/:id` (owner/admin; approval is admin-only), `DELETE /api/posts/:id` (owner/admin)
- **Saves**: `POST /api/saves` (self/admin toggle), `GET /api/saves/user/:user_id` (self/admin)
- **Contacts**: `GET /api/contacts`, `POST /api/contacts`, `DELETE /api/contacts/:id` (admin)

> **Frontend Follow-up Note**: `GET /api/users` and `GET /api/contacts` remain readable without an `Authorization` header to maintain compatibility with the current frontend hooks (`useUsersHook`, `useContactsHook`), with all sensitive user fields (`password`, `token`) stripped. Once the frontend sends `Authorization: Bearer <token>` on those admin hooks, attach `auth, admin` middleware to both routes.
