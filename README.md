# Picture Pink · by Rady

A curated photography and visual inspiration platform managed by **Rady**, built with a React + Vite + Tailwind CSS frontend and a layered Node.js + Express + MongoDB + Socket.IO backend.

---

## Features

- **Curated Public Gallery**: Masonry image feed with live search, date filtering, full-screen detail modal, sharing, and real-time updates via Socket.IO.
- **Creator Accounts & Favourites**: Sign up, sign in, manage profile & avatar uploads (Firebase Storage), publish photos for review, edit/delete your posts, and save favourite images.
- **Admin Studio (Managed by Rady)**: Dashboard overview, user management, post moderation queues (*Approved*, *Pending Review*, *Unapproved*), direct post publishing, and contact inbox management.
- **Light & Dark Mode**: Persistent theme switcher across all public, user, and admin views with uniform `max-w-7xl` page alignment.
- **Hardened Backend Architecture**:
  - Clean **Route → Controller → Service → Model** separation (`server/services/`).
  - JWT (`HS256`) authentication with sign-out revocation, role-based access control (`User` / `Admin`), and ownership checks.
  - Outbound DTO sanitization (passwords and tokens never leak), NoSQL injection sanitizer, security headers, rate limiting, `X-Trace-Id` request tracing, structured logging with credential redaction, health probes (`/health`, `/health/liveness`, `/health/readiness`), and graceful shutdown.

---

## Project Structure

```text
Picture Pink/
├── backend/                  # Express + Mongoose + Socket.IO REST & realtime API
│   ├── server/
│   │   ├── app.js            # Express application factory
│   │   ├── index.js          # Server boot, DB pool connect, Socket.IO & graceful shutdown
│   │   ├── config/           # Environment validation & runtime state
│   │   ├── core/             # Operational errors, AsyncLocalStorage context, Socket manager
│   │   ├── middlewares/      # Security headers, NoSQL sanitize, tracing, rate limit, error handler
│   │   ├── models/           # User, Post, Save, Contact Mongoose schemas
│   │   ├── services/         # Domain business logic, validation, auth rules, cascade deletes
│   │   ├── controllers/      # Thin HTTP adapters delegating to services
│   │   ├── routes/           # REST routes + health probes
│   │   ├── seeds/ & scripts/ # Database seeding utilities
│   │   └── utils/            # DTOs, logger, validation, auth middleware, socket emitters
│   ├── tests/                # Native Node test suite (unit, services, sockets, HTTP integration)
│   └── .env.example
├── frontend/                 # React 18 + Vite 5 + Tailwind CSS + Redux Toolkit SPA
│   ├── public/logo.svg       # Rady + Picture Pink vector emblem & favicon
│   ├── src/
│   │   ├── api/              # Axios client with auth interceptors, signout helper, Socket.IO client
│   │   ├── app/              # Redux Toolkit store (redux-persist) & user slice
│   │   ├── components/       # Logo, ImageGrid, AdminPostsTable, PrivateRoute, ErrorBoundary
│   │   ├── context/          # Light/dark theme provider
│   │   ├── hooks/            # Realtime data hooks, image upload hook, modal scroll lock
│   │   ├── layouts/          # Shared MainLayout, AdminLayout, Header, Footer, layoutConstants
│   │   ├── pages/            # Public, user, and admin pages
│   │   └── utils/            # Pure filtering & real-time list helpers
│   ├── tests/                # Frontend unit tests
│   └── .env.example
└── README.md
```

---

## Prerequisites

- **Node.js** `>= 20` (tested on Node `22.x`)
- **MongoDB** (local instance or MongoDB Atlas)
- **Firebase Storage** project (for profile and post image uploads)

---

## Getting Started

### 1. Backend Setup

```bash
cd backend
cp .env.example .env
npm install
```

Update `backend/.env` with your `MONGO` URI, a strong `JWT_SECRET`, and `CORS_ORIGIN` (default `http://localhost:5173`).

Optional — seed sample data into MongoDB:

```bash
npm run seed             # Seed categories, users, posts, saves, and contacts (idempotent)
npm run seed:categories  # Seed dynamic categories only
npm run seed:users       # Seed users only
npm run seed:reset       # Clear collections and re-seed from scratch
```

Default demo accounts created by the seed script (override via `SEED_ADMIN_PASSWORD` / `SEED_USER_PASSWORD`):
- **Admin**: `admin@picturepink.com` / `Admin@123`
- **User**: `mina@picturepink.com` / `User@123`

Start the backend server:

```bash
npm run dev           # Development with nodemon (http://localhost:5000)
npm start             # Production
```

### 2. Frontend Setup

```bash
cd frontend
cp .env.example .env
npm install
```

Update `frontend/.env` with your backend URLs (`REACT_APP_API_URL`, `REACT_APP_SOCKET_IO`) and Firebase Storage keys, then start Vite:

```bash
npm run dev           # Development server (http://localhost:5173)
```

---

## Testing, Linting & Building

### Backend
```bash
cd backend
npm test              # Runs unit, service, socket, and HTTP integration tests
```

### Frontend
```bash
cd frontend
npm run lint          # ESLint (--max-warnings 0)
npm test              # Unit tests for filters, interceptors, auth, and Redux slice
npm run build         # Code-split production build into frontend/dist
```

---

## API Overview

| Group | Endpoints |
| --- | --- |
| **Health** | `GET /health`, `GET /health/liveness`, `GET /health/readiness` |
| **Auth** | `POST /api/auth/signup`, `POST /api/auth/signin`, `POST /api/auth/signout` |
| **Users** | `GET /api/users`, `GET /api/users/:id`, `PUT /api/users/:id` *(self/admin)*, `DELETE /api/users/:id` *(admin)* |
| **Posts** | `GET /api/posts` *(role-aware, paginated/searchable/category & tag filter)*, `GET /api/posts/meta`, `GET /api/posts/:id`, `GET /api/posts/user/:user_id`, `POST /api/posts` *(auth)*, `PUT /api/posts/:id` *(owner/admin)*, `DELETE /api/posts/:id` *(soft-delete, owner/admin)*, `POST /api/posts/:id/restore` *(admin)* |
| **Categories** | `GET /api/categories`, `POST /api/categories` *(admin)*, `PUT /api/categories/:id` *(admin)*, `DELETE /api/categories/:id` *(admin)* |
| **Saves** | `POST /api/saves` *(toggle, self/admin)*, `GET /api/saves/user/:user_id` *(self/admin)* |
| **Contacts** | `GET /api/contacts`, `POST /api/contacts`, `DELETE /api/contacts/:id` *(admin)* |

For more module-specific details, see [backend/README.md](./backend/README.md) and [frontend/README.md](./frontend/README.md).

---

## Credits

- **Managed by**: Rady
- **Developed by**: [Visal Ou](https://vsl-portfolio.vercel.app)

> The developer credit displayed in the UI (`Footer` and `About Us` page) can be dynamically updated anytime via environment variables in `frontend/.env`:
> ```env
> REACT_APP_DEVELOPER_NAME=Visal Ou
> REACT_APP_DEVELOPER_URL=https://vsl-portfolio.vercel.app
> ```

---

## License

ISC — Managed by **Rady** · Picture Pink.
