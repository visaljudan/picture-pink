import test, { before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { Duplex } from "node:stream";
import mongoose from "mongoose";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "integration-test-jwt-secret-key-2026";
process.env.JWT_EXPIRES_IN = "1h";

import { createApp } from "../server/app.js";
import { setAppShuttingDown } from "../server/config/env.js";
import { setIOForTesting } from "../server/core/socket.js";
import jwt from "jsonwebtoken";
import User from "../server/models/user.model.js";
import Post from "../server/models/post.model.js";
import Save from "../server/models/save.model.js";
import Contact from "../server/models/contact.model.js";

/**
 * In-memory Mongoose query/document simulator enabling full end-to-end HTTP testing
 * of Express routes, middlewares, auth, RBAC, DTOs, and socket emissions without an external DB.
 */
const store = {
  users: new Map(),
  posts: new Map(),
  saves: new Map(),
  contacts: new Map(),
};

const emittedEvents = [];

const makeQuery = (resolver) => {
  const state = {
    selectSpec: null,
    populates: [],
    sortSpec: null,
  };

  const query = {
    select(spec) {
      state.selectSpec = spec;
      return query;
    },
    populate(arg, selectSpec) {
      if (Array.isArray(arg)) {
        for (const item of arg) state.populates.push(item);
      } else if (typeof arg === "string") {
        state.populates.push({ path: arg, select: selectSpec });
      } else if (arg && typeof arg === "object") {
        state.populates.push(arg);
      }
      return query;
    },
    sort(spec) {
      state.sortSpec = spec;
      return query;
    },
    then(onFulfilled, onRejected) {
      return Promise.resolve().then(() => resolver(state)).then(onFulfilled, onRejected);
    },
    catch(onRejected) {
      return query.then(undefined, onRejected);
    },
  };

  return query;
};

const matchesFilter = (doc, filter = {}) => {
  for (const [key, cond] of Object.entries(filter)) {
    if (key === "$or" && Array.isArray(cond)) {
      if (!cond.some((sub) => matchesFilter(doc, sub))) return false;
      continue;
    }

    const val = doc[key];
    if (cond && typeof cond === "object" && !(cond instanceof mongoose.Types.ObjectId) && !(cond instanceof RegExp)) {
      if ("$regex" in cond) {
        const regex = cond.$regex instanceof RegExp ? cond.$regex : new RegExp(cond.$regex, cond.$options);
        if (typeof val !== "string" || !regex.test(val)) return false;
      }
      if ("$ne" in cond) {
        if (String(val) === String(cond.$ne)) return false;
      }
      if ("$in" in cond) {
        const set = cond.$in.map(String);
        if (!set.includes(String(val))) return false;
      }
      continue;
    }

    if (String(val) !== String(cond)) return false;
  }
  return true;
};

const cloneUser = (raw, { includePassword = false, includeToken = false } = {}) => {
  if (!raw) return null;
  const copy = { ...raw };
  if (!includePassword) delete copy.password;
  if (!includeToken) delete copy.token;

  copy.toObject = () => {
    const obj = { ...copy };
    delete obj.toObject;
    delete obj.save;
    delete obj.populate;
    delete obj.password;
    delete obj.token;
    return obj;
  };
  copy.save = async function () {
    const existing = store.users.get(String(this._id)) || {};
    const updated = {
      ...existing,
      ...this,
      updatedAt: new Date().toISOString(),
    };
    delete updated.toObject;
    delete updated.save;
    delete updated.populate;
    store.users.set(String(this._id), updated);
    return this;
  };
  return copy;
};

const hydratePost = (raw, populates = []) => {
  if (!raw) return null;
  const copy = { ...raw };

  const applyPopulates = (popList) => {
    for (const pop of popList) {
      if (pop.path === "user_id" && copy.user_id) {
        const uId = typeof copy.user_id === "object" ? copy.user_id._id : copy.user_id;
        const found = store.users.get(String(uId));
        copy.user_id = found ? cloneUser(found) : null;
      }
    }
  };

  applyPopulates(populates);

  copy.populate = async function (path, select) {
    const list = Array.isArray(path)
      ? path
      : typeof path === "string"
        ? [{ path, select }]
        : [path];
    applyPopulates(list);
    return this;
  };
  copy.save = async function () {
    const stored = {
      ...this,
      user_id: typeof this.user_id === "object" && this.user_id ? this.user_id._id : this.user_id,
      updatedAt: new Date().toISOString(),
    };
    delete stored.save;
    delete stored.populate;
    delete stored.toObject;
    store.posts.set(String(this._id), stored);
    return this;
  };
  copy.toObject = () => {
    const obj = { ...copy };
    delete obj.save;
    delete obj.populate;
    delete obj.toObject;
    return obj;
  };
  return copy;
};

const hydrateSave = (raw, populates = []) => {
  if (!raw) return null;
  const copy = { ...raw };

  const applyPopulates = (popList) => {
    for (const pop of popList) {
      if (pop.path === "user_id" && copy.user_id) {
        const uId = typeof copy.user_id === "object" ? copy.user_id._id : copy.user_id;
        const found = store.users.get(String(uId));
        copy.user_id = found ? cloneUser(found) : null;
      }
      if (pop.path === "post_id" && copy.post_id) {
        const pId = typeof copy.post_id === "object" ? copy.post_id._id : copy.post_id;
        const foundPost = store.posts.get(String(pId));
        const nestedPops = pop.populate ? [pop.populate] : [];
        copy.post_id = foundPost ? hydratePost(foundPost, nestedPops) : null;
      }
    }
  };

  applyPopulates(populates);

  copy.populate = async function (path, select) {
    const list = Array.isArray(path)
      ? path
      : typeof path === "string"
        ? [{ path, select }]
        : [path];
    applyPopulates(list);
    return this;
  };
  copy.toObject = () => {
    const obj = { ...copy };
    delete obj.populate;
    delete obj.toObject;
    return obj;
  };
  return copy;
};

const originals = {};

const installModelMocks = () => {
  // User mocks
  originals.userSave = User.prototype.save;
  originals.userFind = User.find;
  originals.userFindOne = User.findOne;
  originals.userFindById = User.findById;
  originals.userFindByIdAndDelete = User.findByIdAndDelete;

  User.prototype.save = async function () {
    const id = String(this._id || new mongoose.Types.ObjectId());
    this._id = id;
    const now = new Date().toISOString();
    const record = {
      _id: id,
      name: this.name,
      email: this.email,
      role: this.role || "User",
      profile_image:
        this.profile_image ||
        "https://images.vexels.com/content/147101/preview/instagram-profile-button-68a534.png",
      password: this.password,
      token: this.token ?? null,
      createdAt: this.createdAt || now,
      updatedAt: now,
    };
    store.users.set(id, record);
    return cloneUser(record, { includePassword: true, includeToken: true });
  };

  User.find = (filter = {}) =>
    makeQuery(({ selectSpec }) => {
      const includePassword = String(selectSpec || "").includes("+password");
      const includeToken = String(selectSpec || "").includes("+token");
      return Array.from(store.users.values())
        .filter((u) => matchesFilter(u, filter))
        .map((u) => cloneUser(u, { includePassword, includeToken }));
    });

  User.findOne = (filter = {}) =>
    makeQuery(({ selectSpec }) => {
      const includePassword = String(selectSpec || "").includes("+password");
      const includeToken = String(selectSpec || "").includes("+token");
      const found = Array.from(store.users.values()).find((u) => matchesFilter(u, filter));
      return found ? cloneUser(found, { includePassword, includeToken }) : null;
    });

  User.findById = (id) =>
    makeQuery(({ selectSpec }) => {
      const includePassword = String(selectSpec || "").includes("+password");
      const includeToken = String(selectSpec || "").includes("+token");
      const found = store.users.get(String(id));
      return found ? cloneUser(found, { includePassword, includeToken }) : null;
    });

  User.findByIdAndDelete = async (id) => {
    const found = store.users.get(String(id));
    if (!found) return null;
    store.users.delete(String(id));
    return cloneUser(found);
  };

  // Post mocks
  originals.postSave = Post.prototype.save;
  originals.postFind = Post.find;
  originals.postFindById = Post.findById;
  originals.postFindByIdAndDelete = Post.findByIdAndDelete;
  originals.postDeleteMany = Post.deleteMany;

  Post.prototype.save = async function () {
    const id = String(this._id || new mongoose.Types.ObjectId());
    this._id = id;
    const now = new Date().toISOString();
    const record = {
      _id: id,
      user_id: String(this.user_id),
      title: this.title,
      description: this.description,
      status: this.status || "active",
      approve: this.approve || "pending",
      image: this.image,
      createdAt: now,
      updatedAt: now,
    };
    store.posts.set(id, record);
    return hydratePost(record);
  };

  Post.find = (filter = {}) =>
    makeQuery(({ populates }) =>
      Array.from(store.posts.values())
        .filter((p) => matchesFilter(p, filter))
        .map((p) => hydratePost(p, populates))
    );

  Post.findById = (id) =>
    makeQuery(({ populates }) => {
      const found = store.posts.get(String(id));
      return found ? hydratePost(found, populates) : null;
    });

  Post.findByIdAndDelete = async (id) => {
    const found = store.posts.get(String(id));
    if (!found) return null;
    store.posts.delete(String(id));
    return hydratePost(found);
  };

  Post.deleteMany = async (filter = {}) => {
    let deletedCount = 0;
    for (const [id, p] of Array.from(store.posts.entries())) {
      if (matchesFilter(p, filter)) {
        store.posts.delete(id);
        deletedCount += 1;
      }
    }
    return { deletedCount };
  };

  // Save mocks
  originals.saveSave = Save.prototype.save;
  originals.saveFind = Save.find;
  originals.saveFindOneAndDelete = Save.findOneAndDelete;
  originals.saveDeleteMany = Save.deleteMany;

  Save.prototype.save = async function () {
    const id = String(this._id || new mongoose.Types.ObjectId());
    this._id = id;
    const now = new Date().toISOString();
    const record = {
      _id: id,
      user_id: String(this.user_id),
      post_id: String(this.post_id),
      createdAt: now,
      updatedAt: now,
    };
    store.saves.set(id, record);
    return hydrateSave(record);
  };

  Save.find = (filter = {}) =>
    makeQuery(({ populates }) =>
      Array.from(store.saves.values())
        .filter((s) => matchesFilter(s, filter))
        .map((s) => hydrateSave(s, populates))
    );

  Save.findOneAndDelete = async (filter = {}) => {
    const found = Array.from(store.saves.values()).find((s) => matchesFilter(s, filter));
    if (!found) return null;
    store.saves.delete(String(found._id));
    return hydrateSave(found);
  };

  Save.deleteMany = async (filter = {}) => {
    let deletedCount = 0;
    for (const [id, s] of Array.from(store.saves.entries())) {
      if (matchesFilter(s, filter)) {
        store.saves.delete(id);
        deletedCount += 1;
      }
    }
    return { deletedCount };
  };

  // Contact mocks
  originals.contactSave = Contact.prototype.save;
  originals.contactFind = Contact.find;
  originals.contactFindByIdAndDelete = Contact.findByIdAndDelete;

  Contact.prototype.save = async function () {
    const id = String(this._id || new mongoose.Types.ObjectId());
    this._id = id;
    const now = new Date().toISOString();
    const record = {
      _id: id,
      name: this.name,
      email: this.email,
      subject: this.subject,
      message: this.message,
      createdAt: now,
      updatedAt: now,
    };
    store.contacts.set(id, record);
    return { ...record };
  };

  Contact.find = (filter = {}) =>
    makeQuery(() =>
      Array.from(store.contacts.values())
        .filter((c) => matchesFilter(c, filter))
        .map((c) => ({ ...c }))
    );

  Contact.findByIdAndDelete = async (id) => {
    const found = store.contacts.get(String(id));
    if (!found) return null;
    store.contacts.delete(String(id));
    return { ...found };
  };
};

const restoreModelMocks = () => {
  User.prototype.save = originals.userSave;
  User.find = originals.userFind;
  User.findOne = originals.userFindOne;
  User.findById = originals.userFindById;
  User.findByIdAndDelete = originals.userFindByIdAndDelete;

  Post.prototype.save = originals.postSave;
  Post.find = originals.postFind;
  Post.findById = originals.postFindById;
  Post.findByIdAndDelete = originals.postFindByIdAndDelete;
  Post.deleteMany = originals.postDeleteMany;

  Save.prototype.save = originals.saveSave;
  Save.find = originals.saveFind;
  Save.findOneAndDelete = originals.saveFindOneAndDelete;
  Save.deleteMany = originals.saveDeleteMany;

  Contact.prototype.save = originals.contactSave;
  Contact.find = originals.contactFind;
  Contact.findByIdAndDelete = originals.contactFindByIdAndDelete;
};

let server;

/**
 * In-memory HTTP/1.1 transport over a Node Duplex socket fed directly into http.Server.
 * Executes the full Node HTTP parser + Express middleware stack without requiring TCP loopback.
 */
const sendRawHttp = (httpServer, { method = "GET", path, headers = {}, body }) =>
  new Promise((resolve, reject) => {
    const responseChunks = [];
    const payloadBuf =
      body !== undefined
        ? Buffer.from(typeof body === "string" ? body : JSON.stringify(body), "utf8")
        : null;

    const reqHeaders = {
      Host: "localhost",
      Connection: "close",
      Accept: "application/json",
      ...headers,
    };

    if (payloadBuf) {
      if (!Object.keys(reqHeaders).some((k) => k.toLowerCase() === "content-type")) {
        reqHeaders["Content-Type"] = "application/json";
      }
      reqHeaders["Content-Length"] = String(payloadBuf.byteLength);
    }

    const headLines = [
      `${method.toUpperCase()} ${path} HTTP/1.1`,
      ...Object.entries(reqHeaders).map(([k, v]) => `${k}: ${v}`),
      "",
      "",
    ].join("\r\n");

    const rawRequest = payloadBuf
      ? Buffer.concat([Buffer.from(headLines, "utf8"), payloadBuf])
      : Buffer.from(headLines, "utf8");

    let pushed = false;
    const socket = new Duplex({
      read() {
        if (!pushed) {
          pushed = true;
          this.push(rawRequest);
        }
      },
      write(chunk, _enc, callback) {
        responseChunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        callback();
      },
      final(callback) {
        callback();
      },
    });

    socket.remoteAddress = "127.0.0.1";
    socket.remotePort = 54321;
    socket.setTimeout = () => socket;
    socket.setNoDelay = () => socket;
    socket.setKeepAlive = () => socket;

    socket.on("error", reject);
    socket.on("finish", () => {
      const raw = Buffer.concat(responseChunks).toString("utf8");
      const sepIndex = raw.indexOf("\r\n\r\n");
      if (sepIndex === -1) {
        return reject(new Error(`Malformed HTTP response: ${raw}`));
      }

      const headerBlock = raw.slice(0, sepIndex);
      const rawBody = raw.slice(sepIndex + 4);
      const [statusLine, ...headerLines] = headerBlock.split("\r\n");
      const statusMatch = statusLine.match(/^HTTP\/\d\.\d\s+(\d+)/);
      const status = statusMatch ? Number.parseInt(statusMatch[1], 10) : 500;

      const parsedHeaders = new Map();
      for (const line of headerLines) {
        const colonIdx = line.indexOf(":");
        if (colonIdx !== -1) {
          const name = line.slice(0, colonIdx).trim().toLowerCase();
          const val = line.slice(colonIdx + 1).trim();
          parsedHeaders.set(name, val);
        }
      }

      let decodedBody = rawBody;
      if (parsedHeaders.get("transfer-encoding") === "chunked") {
        let cursor = 0;
        let out = "";
        while (cursor < rawBody.length) {
          const lineEnd = rawBody.indexOf("\r\n", cursor);
          if (lineEnd === -1) break;
          const chunkSize = Number.parseInt(rawBody.slice(cursor, lineEnd).trim(), 16);
          if (!chunkSize) break;
          out += rawBody.slice(lineEnd + 2, lineEnd + 2 + chunkSize);
          cursor = lineEnd + 2 + chunkSize + 2;
        }
        decodedBody = out;
      }

      let json = null;
      try {
        json = JSON.parse(decodedBody);
      } catch {
        json = null;
      }

      resolve({
        status,
        headers: {
          get: (k) => parsedHeaders.get(k.toLowerCase()) ?? null,
        },
        body: json,
      });
    });

    httpServer.emit("connection", socket);
  });

const api = async (path, { method = "GET", body, token, headers = {} } = {}) => {
  const reqHeaders = {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...headers,
  };
  return sendRawHttp(server, { method, path, headers: reqHeaders, body });
};

const signupAndPromoteAdmin = async (email = "admin@example.com") => {
  const res = await api("/api/auth/signup", {
    method: "POST",
    body: { name: "Admin User", email, password: "password123" },
  });
  const stored = store.users.get(res.body.data._id);
  stored.role = "Admin";
  store.users.set(res.body.data._id, stored);
  const signin = await api("/api/auth/signin", {
    method: "POST",
    body: { email, password: "password123" },
  });
  return signin.body.data;
};

before(async () => {
  installModelMocks();
  setIOForTesting({
    emit(event, data) {
      emittedEvents.push({ event, data });
    },
  });

  const app = createApp({ nodeEnv: "test", corsOrigins: "*" });
  server = createServer(app);
});

after(async () => {
  setIOForTesting(null);
  restoreModelMocks();
});

beforeEach(() => {
  store.users.clear();
  store.posts.clear();
  store.saves.clear();
  store.contacts.clear();
  emittedEvents.length = 0;
});

test("Health probes, security headers, X-Trace-Id, 404, and malformed JSON", async () => {
  const live = await api("/health/liveness");
  assert.equal(live.status, 200);
  assert.equal(live.body.success, true);
  assert.equal(live.headers.get("x-content-type-options"), "nosniff");
  assert.equal(live.headers.get("x-frame-options"), "DENY");
  assert.equal(live.headers.get("x-powered-by"), null);
  assert.ok(live.headers.get("x-trace-id"));

  // Custom trace id echoed back
  const traced = await api("/health/liveness", {
    headers: { "x-trace-id": "trace-abc-12345" },
  });
  assert.equal(traced.headers.get("x-trace-id"), "trace-abc-12345");

  // Unknown route returns structured 404 JSON
  const missing = await api("/api/does-not-exist");
  assert.equal(missing.status, 404);
  assert.equal(missing.body.success, false);
  assert.equal(missing.body.errorCode, "ROUTE_NOT_FOUND");

  // Malformed JSON returns 400 INVALID_JSON
  const badJson = await api("/api/auth/signin", {
    method: "POST",
    body: "{bad-json",
    headers: { "Content-Type": "application/json" },
  });
  assert.equal(badJson.status, 400);
  assert.equal(badJson.body.errorCode, "INVALID_JSON");
});

test("Auth signup/signin/signout: validation, case-insensitive emails, no secret leaks, revocation", async () => {
  // Regression test: invalid email must NOT crash or create a user
  const invalidEmail = await api("/api/auth/signup", {
    method: "POST",
    body: { name: "Alice", email: "not-an-email", password: "password123" },
  });
  assert.equal(invalidEmail.status, 422);
  assert.equal(store.users.size, 0);

  // Missing fields must NOT throw TypeError
  const emptyBody = await api("/api/auth/signup", { method: "POST", body: {} });
  assert.equal(emptyBody.status, 422);

  // Valid signup with mixed-case email
  const signedUp = await api("/api/auth/signup", {
    method: "POST",
    body: { name: "  Alice  ", email: "Alice@Example.COM", password: "password123" },
  });
  assert.equal(signedUp.status, 201);
  assert.equal(signedUp.body.success, true);
  assert.equal(signedUp.body.data.name, "Alice");
  assert.equal(signedUp.body.data.email, "alice@example.com");
  assert.ok(signedUp.body.data.token);
  assert.equal("password" in signedUp.body.data, false);

  // Socket event userCreated MUST NOT leak password or token
  const createdEvent = emittedEvents.find((e) => e.event === "userCreated");
  assert.ok(createdEvent);
  assert.equal("password" in createdEvent.data, false);
  assert.equal("token" in createdEvent.data, false);

  // Duplicate signup (different case) -> 409
  const duplicate = await api("/api/auth/signup", {
    method: "POST",
    body: { name: "Alice 2", email: "ALICE@example.com", password: "password123" },
  });
  assert.equal(duplicate.status, 409);

  // Signin with wrong password -> 401
  const wrongPw = await api("/api/auth/signin", {
    method: "POST",
    body: { email: "alice@example.com", password: "wrongpassword" },
  });
  assert.equal(wrongPw.status, 401);

  // Signin with mixed case -> 200 without password
  const signedIn = await api("/api/auth/signin", {
    method: "POST",
    body: { email: "ALICE@EXAMPLE.COM", password: "password123" },
  });
  assert.equal(signedIn.status, 200);
  assert.ok(signedIn.body.data.token);
  assert.equal("password" in signedIn.body.data, false);

  // Regex injection attempt on signin MUST NOT match Alice
  const regexAttack = await api("/api/auth/signin", {
    method: "POST",
    body: { email: ".*", password: "password123" },
  });
  assert.equal(regexAttack.status, 400);

  // Signout revokes token immediately
  const signoutRes = await api("/api/auth/signout", {
    method: "POST",
    token: signedIn.body.data.token,
  });
  assert.equal(signoutRes.status, 200);

  // Using revoked token on protected endpoint fails with 401
  const afterSignout = await api(`/api/users/${signedIn.body.data._id}`, {
    method: "PUT",
    token: signedIn.body.data.token,
    body: { name: "Should Fail" },
  });
  assert.equal(afterSignout.status, 401);
  assert.equal(afterSignout.body.errorCode, "TOKEN_REVOKED");
});

test("Users endpoints: no password/token leaks, ownership enforcement, self-update preserves token, cascade delete", async () => {
  const admin = await signupAndPromoteAdmin();
  const aliceRes = await api("/api/auth/signup", {
    method: "POST",
    body: { name: "Alice", email: "alice@example.com", password: "password123" },
  });
  const alice = aliceRes.body.data;

  const bobRes = await api("/api/auth/signup", {
    method: "POST",
    body: { name: "Bob", email: "bob@example.com", password: "password123" },
  });
  const bob = bobRes.body.data;

  // Public GET /users and GET /users/:id NEVER leak password or token
  const allUsers = await api("/api/users");
  assert.equal(allUsers.status, 200);
  assert.equal(allUsers.body.data.length, 3);
  for (const u of allUsers.body.data) {
    assert.equal("password" in u, false);
    assert.equal("token" in u, false);
  }

  const singleUser = await api(`/api/users/${alice._id}`);
  assert.equal(singleUser.status, 200);
  assert.equal("password" in singleUser.body.data, false);
  assert.equal("token" in singleUser.body.data, false);

  // IDOR check: Bob CANNOT update Alice
  const idorUpdate = await api(`/api/users/${alice._id}`, {
    method: "PUT",
    token: bob.token,
    body: { name: "Hacked Alice" },
  });
  assert.equal(idorUpdate.status, 403);

  // Self-update preserves token for frontend SettingPage Redux updateSuccess
  const selfUpdate = await api(`/api/users/${alice._id}`, {
    method: "PUT",
    token: alice.token,
    body: { name: "Alice Updated", password: "" },
  });
  assert.equal(selfUpdate.status, 200);
  assert.equal(selfUpdate.body.data.name, "Alice Updated");
  assert.equal(selfUpdate.body.data.token, alice.token);
  assert.equal("password" in selfUpdate.body.data, false);

  // Admin updating Alice succeeds and does NOT leak Alice's token
  const adminUpdate = await api(`/api/users/${alice._id}`, {
    method: "PUT",
    token: admin.token,
    body: { name: "Alice By Admin" },
  });
  assert.equal(adminUpdate.status, 200);
  assert.equal("token" in adminUpdate.body.data, false);

  // Regular user CANNOT delete another user
  const nonAdminDelete = await api(`/api/users/${alice._id}`, {
    method: "DELETE",
    token: bob.token,
  });
  assert.equal(nonAdminDelete.status, 403);

  // Create a post + save by Alice, then Admin deletes Alice -> cascades post & saves
  const postRes = await api("/api/posts", {
    method: "POST",
    token: alice.token,
    body: {
      user_id: alice._id,
      title: "Alice Post",
      description: "Desc",
      image: "https://example.com/alice.png",
    },
  });
  assert.equal(postRes.status, 201);

  await api("/api/saves", {
    method: "POST",
    token: bob.token,
    body: { user_id: bob._id, post_id: postRes.body.data._id },
  });
  assert.equal(store.posts.size, 1);
  assert.equal(store.saves.size, 1);

  const adminDelete = await api(`/api/users/${alice._id}`, {
    method: "DELETE",
    token: admin.token,
  });
  assert.equal(adminDelete.status, 200);
  assert.equal(store.posts.size, 0);
  assert.equal(store.saves.size, 0);
});

test("Posts endpoints: RBAC/ownership, approval guard, optionalAuth ProfilePage compatibility, cascade delete", async () => {
  const admin = await signupAndPromoteAdmin();
  const alice = (
    await api("/api/auth/signup", {
      method: "POST",
      body: { name: "Alice", email: "alice@example.com", password: "password123" },
    })
  ).body.data;
  const bob = (
    await api("/api/auth/signup", {
      method: "POST",
      body: { name: "Bob", email: "bob@example.com", password: "password123" },
    })
  ).body.data;

  // Regular user cannot spoof another user_id
  const spoofCreate = await api("/api/posts", {
    method: "POST",
    token: bob.token,
    body: {
      user_id: alice._id,
      title: "Spoofed",
      description: "Spoofed desc",
      image: "https://example.com/a.png",
    },
  });
  assert.equal(spoofCreate.status, 403);

  // Regular user cannot self-approve a post
  const selfApproveCreate = await api("/api/posts", {
    method: "POST",
    token: alice.token,
    body: {
      user_id: alice._id,
      title: "Sneaky",
      description: "Desc",
      approve: "approved",
      image: "https://example.com/a.png",
    },
  });
  assert.equal(selfApproveCreate.status, 403);

  // Regular user creates pending post -> populated user_id sanitized
  const pendingPost = (
    await api("/api/posts", {
      method: "POST",
      token: alice.token,
      body: {
        user_id: alice._id,
        title: "Alice Pending",
        description: "Pending post",
        image: "https://example.com/pending.png",
      },
    })
  ).body.data;
  assert.equal(pendingPost.approve, "pending");
  assert.equal(pendingPost.user_id.email, "alice@example.com");
  assert.equal("password" in pendingPost.user_id, false);
  assert.equal("token" in pendingPost.user_id, false);

  // Regular user creates a second post that Admin approves
  const approvedPost = (
    await api("/api/posts", {
      method: "POST",
      token: alice.token,
      body: {
        user_id: alice._id,
        title: "Alice Approved",
        description: "Approved post",
        image: "https://example.com/approved.png",
      },
    })
  ).body.data;

  // Owner cannot self-approve via PUT
  const ownerApproveAttempt = await api(`/api/posts/${approvedPost._id}`, {
    method: "PUT",
    token: alice.token,
    body: { approve: "approved" },
  });
  assert.equal(ownerApproveAttempt.status, 403);

  // Bob cannot edit Alice's post
  const bobEditAttempt = await api(`/api/posts/${approvedPost._id}`, {
    method: "PUT",
    token: bob.token,
    body: { title: "Hijacked" },
  });
  assert.equal(bobEditAttempt.status, 403);

  // Admin CAN approve Alice's post
  const adminApprove = await api(`/api/posts/${approvedPost._id}`, {
    method: "PUT",
    token: admin.token,
    body: { approve: "approved" },
  });
  assert.equal(adminApprove.status, 200);
  assert.equal(adminApprove.body.data.approve, "approved");

  // ProfilePage compatibility: Bearer undefined / public caller sees ONLY approved+active posts
  const publicProfilePosts = await api(`/api/posts/user/${alice._id}`, {
    headers: { Authorization: "Bearer undefined" },
  });
  assert.equal(publicProfilePosts.status, 200);
  assert.equal(publicProfilePosts.body.data.length, 1);
  assert.equal(publicProfilePosts.body.data[0]._id, approvedPost._id);

  // AccountPage compatibility: owner sees ALL their posts (approved + pending)
  const ownerPosts = await api(`/api/posts/user/${alice._id}`, {
    token: alice.token,
  });
  assert.equal(ownerPosts.status, 200);
  assert.equal(ownerPosts.body.data.length, 2);

  // Bob cannot delete Alice's post
  const bobDeleteAttempt = await api(`/api/posts/${approvedPost._id}`, {
    method: "DELETE",
    token: bob.token,
  });
  assert.equal(bobDeleteAttempt.status, 403);

  // Save the post then Alice deletes it -> cascades save cleanup
  await api("/api/saves", {
    method: "POST",
    token: bob.token,
    body: { user_id: bob._id, post_id: approvedPost._id },
  });
  assert.equal(store.saves.size, 1);

  const ownerDelete = await api(`/api/posts/${approvedPost._id}`, {
    method: "DELETE",
    token: alice.token,
  });
  assert.equal(ownerDelete.status, 200);
  assert.equal(store.saves.size, 0);
});

test("Saves endpoints: ownership isolation, toggle behavior, populated DTO, and string ID on saveDeleted", async () => {
  const alice = (
    await api("/api/auth/signup", {
      method: "POST",
      body: { name: "Alice", email: "alice@example.com", password: "password123" },
    })
  ).body.data;
  const bob = (
    await api("/api/auth/signup", {
      method: "POST",
      body: { name: "Bob", email: "bob@example.com", password: "password123" },
    })
  ).body.data;

  const post = (
    await api("/api/posts", {
      method: "POST",
      token: alice.token,
      body: {
        user_id: alice._id,
        title: "Art",
        description: "Nice art",
        image: "https://example.com/art.png",
      },
    })
  ).body.data;

  // Empty saves returns 200 with empty array (never undefined)
  const emptySaves = await api(`/api/saves/user/${bob._id}`, { token: bob.token });
  assert.equal(emptySaves.status, 200);
  assert.equal(emptySaves.body.success, true);
  assert.deepEqual(emptySaves.body.data, []);

  // IDOR check: Bob cannot view or mutate Alice's saves
  assert.equal((await api(`/api/saves/user/${alice._id}`, { token: bob.token })).status, 403);
  assert.equal(
    (
      await api("/api/saves", {
        method: "POST",
        token: bob.token,
        body: { user_id: alice._id, post_id: post._id },
      })
    ).status,
    403
  );

  // First POST creates save and emits populated saveCreated
  const createSave = await api("/api/saves", {
    method: "POST",
    token: bob.token,
    body: { user_id: bob._id, post_id: post._id },
  });
  assert.equal(createSave.status, 201);
  assert.equal(createSave.body.data.post_id._id, post._id);
  assert.equal("password" in createSave.body.data.user_id, false);

  const createdEvent = emittedEvents.find((e) => e.event === "saveCreated");
  assert.ok(createdEvent);
  assert.equal(createdEvent.data.post_id._id, post._id);

  // Second POST deletes save and emits saveDeleted with string ID (matches frontend useSave.js)
  const removeSave = await api("/api/saves", {
    method: "POST",
    token: bob.token,
    body: { user_id: bob._id, post_id: post._id },
  });
  assert.equal(removeSave.status, 200);

  const deletedEvent = emittedEvents.find((e) => e.event === "saveDeleted");
  assert.ok(deletedEvent);
  assert.equal(typeof deletedEvent.data, "string");
  assert.equal(deletedEvent.data, createSave.body.data._id);
});

test("Contacts endpoints: email validation, list message, and admin-only deletion", async () => {
  const admin = await signupAndPromoteAdmin();
  const alice = (
    await api("/api/auth/signup", {
      method: "POST",
      body: { name: "Alice", email: "alice@example.com", password: "password123" },
    })
  ).body.data;

  // Invalid email rejected with 422
  const badContact = await api("/api/contacts", {
    method: "POST",
    body: { name: "Visitor", email: "bad-email", subject: "Hi", message: "Test" },
  });
  assert.equal(badContact.status, 422);

  // Valid contact created
  const created = await api("/api/contacts", {
    method: "POST",
    body: {
      name: "  Visitor  ",
      email: "Visitor@Example.COM",
      subject: "Question",
      message: "Love Picture Pink!",
    },
  });
  assert.equal(created.status, 201);
  assert.equal(created.body.data.email, "visitor@example.com");

  // GET /contacts returns proper message
  const list = await api("/api/contacts");
  assert.equal(list.status, 200);
  assert.equal(list.body.message, "Contacts found");
  assert.equal(list.body.data.length, 1);

  // Regular user CANNOT delete contact -> 403
  const userDelete = await api(`/api/contacts/${created.body.data._id}`, {
    method: "DELETE",
    token: alice.token,
  });
  assert.equal(userDelete.status, 403);

  // Admin CAN delete contact -> 200
  const adminDelete = await api(`/api/contacts/${created.body.data._id}`, {
    method: "DELETE",
    token: admin.token,
  });
  assert.equal(adminDelete.status, 200);
  assert.equal(store.contacts.size, 0);
});

test("Security hardening: mass assignment, NoSQL injection, expired/none JWTs, payload limits, and shutdown readiness", async () => {
  // 1. Role mass assignment blocked on signup & profile update
  const signupRes = await api("/api/auth/signup", {
    method: "POST",
    body: {
      name: "Regular",
      email: "regular@example.com",
      password: "password123",
      role: "Admin",
    },
  });
  assert.equal(signupRes.status, 201);
  assert.equal(signupRes.body.data.role, "User");

  const selfUpdateRole = await api(`/api/users/${signupRes.body.data._id}`, {
    method: "PUT",
    token: signupRes.body.data.token,
    body: {
      name: "Regular Still",
      email: "regular@example.com", // unchanged own email must succeed (SettingPage behavior)
      role: "Admin",
      password: "newpassword456",
    },
  });
  assert.equal(selfUpdateRole.status, 200);
  assert.equal(selfUpdateRole.body.data.role, "User");
  assert.equal(selfUpdateRole.body.data.token, signupRes.body.data.token);

  // Old password rejected, new password works
  const oldPwSignin = await api("/api/auth/signin", {
    method: "POST",
    body: { email: "regular@example.com", password: "password123" },
  });
  assert.equal(oldPwSignin.status, 401);

  const newPwSignin = await api("/api/auth/signin", {
    method: "POST",
    body: { email: "regular@example.com", password: "newpassword456" },
  });
  assert.equal(newPwSignin.status, 200);

  // 2. NoSQL injection operators stripped before controller
  const nosqlSignin = await api("/api/auth/signin", {
    method: "POST",
    body: { email: { $ne: "" }, password: { $ne: "" } },
  });
  assert.equal(nosqlSignin.status, 400);

  // 3. Expired JWT rejected with TOKEN_EXPIRED
  const expiredToken = jwt.sign(
    { id: signupRes.body.data._id, role: "User" },
    process.env.JWT_SECRET,
    { algorithm: "HS256", expiresIn: -10 }
  );
  const expiredRes = await api(`/api/users/${signupRes.body.data._id}`, {
    method: "PUT",
    token: expiredToken,
    body: { name: "Should Not Work" },
  });
  assert.equal(expiredRes.status, 401);
  assert.equal(expiredRes.body.errorCode, "TOKEN_EXPIRED");

  // 4. Unsigned alg:none JWT rejected
  const unsignedHeader = Buffer.from(JSON.stringify({ alg: "none", typ: "JWT" })).toString("base64url");
  const unsignedPayload = Buffer.from(
    JSON.stringify({ id: signupRes.body.data._id, role: "Admin" })
  ).toString("base64url");
  const algNoneToken = `${unsignedHeader}.${unsignedPayload}.`;
  const algNoneRes = await api(`/api/users/${signupRes.body.data._id}`, {
    method: "PUT",
    token: algNoneToken,
    body: { name: "Forged" },
  });
  assert.equal(algNoneRes.status, 401);
  assert.equal(algNoneRes.body.errorCode, "INVALID_TOKEN");

  // 5. Invalid image URL (javascript:) rejected on post creation
  const xssImageRes = await api("/api/posts", {
    method: "POST",
    token: newPwSignin.body.data.token,
    body: {
      title: "Bad Image",
      description: "XSS attempt",
      image: "javascript:alert(1)",
    },
  });
  assert.equal(xssImageRes.status, 422);

  // 6. Admin can create pre-approved post without explicit status (CreatePostPage behavior)
  const admin = await signupAndPromoteAdmin("admin2@example.com");
  const adminPost = await api("/api/posts", {
    method: "POST",
    token: admin.token,
    body: {
      user_id: admin._id,
      title: "Admin Post",
      description: "Published directly",
      approve: "approved",
      image: "https://example.com/admin.png",
    },
  });
  assert.equal(adminPost.status, 201);
  assert.equal(adminPost.body.data.approve, "approved");
  assert.equal(adminPost.body.data.status, "active");

  // 7. Oversized JSON payload returns 413 PAYLOAD_TOO_LARGE
  const smallLimitServer = createServer(createApp({ nodeEnv: "test", bodyLimit: "100b" }));
  const hugeRes = await sendRawHttp(smallLimitServer, {
    method: "POST",
    path: "/api/contacts",
    body: { name: "A", email: "a@b.com", subject: "S", message: "x".repeat(500) },
  });
  assert.equal(hugeRes.status, 413);
  assert.equal(hugeRes.body.errorCode, "PAYLOAD_TOO_LARGE");

  // 8. Readiness probe returns 503 when shutting down / DB disconnected
  setAppShuttingDown(true);
  try {
    const readiness = await api("/health/readiness");
    assert.equal(readiness.status, 503);
    assert.equal(readiness.body.error.shuttingDown, true);
  } finally {
    setAppShuttingDown(false);
  }
});
