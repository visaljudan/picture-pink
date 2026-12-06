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
import Category from "../server/models/category.model.js";
import Post from "../server/models/post.model.js";
import Save from "../server/models/save.model.js";
import Contact from "../server/models/contact.model.js";

/**
 * In-memory Mongoose query/document simulator enabling full end-to-end HTTP testing
 * of Express routes, middlewares, auth, RBAC, DTOs, and socket emissions without an external DB.
 */
const store = {
  users: new Map(),
  categories: new Map(),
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
    skipCount: 0,
    limitCount: null,
    isLean: false,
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
    skip(n) {
      state.skipCount = n;
      return query;
    },
    limit(n) {
      state.limitCount = n;
      return query;
    },
    lean() {
      state.isLean = true;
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
    if (
      cond &&
      typeof cond === "object" &&
      !(cond instanceof mongoose.Types.ObjectId) &&
      !(cond instanceof RegExp) &&
      !(cond instanceof Date)
    ) {
      if ("$regex" in cond) {
        const regex = cond.$regex instanceof RegExp ? cond.$regex : new RegExp(cond.$regex, cond.$options);
        if (Array.isArray(val)) {
          if (!val.some((el) => typeof el === "string" && regex.test(el))) return false;
        } else if (typeof val !== "string" || !regex.test(val)) {
          return false;
        }
      }
      if ("$ne" in cond) {
        if (val === cond.$ne || (val !== undefined && String(val) === String(cond.$ne))) {
          return false;
        }
      }
      if ("$in" in cond) {
        const set = cond.$in.map(String);
        if (!set.includes(String(val))) return false;
      }
      if ("$gte" in cond) {
        if (new Date(val).getTime() < new Date(cond.$gte).getTime()) return false;
      }
      if ("$lt" in cond) {
        if (new Date(val).getTime() >= new Date(cond.$lt).getTime()) return false;
      }
      continue;
    }

    if (typeof cond === "boolean") {
      if (Boolean(val) !== cond) return false;
      continue;
    }

    if (Array.isArray(val)) {
      if (!val.some((el) => String(el) === String(cond))) return false;
      continue;
    }

    if (String(val) !== String(cond)) return false;
  }
  return true;
};

const applySortAndSlice = (items, { sortSpec, skipCount, limitCount }) => {
  const result = [...items];
  if (sortSpec && "createdAt" in sortSpec) {
    const dir = sortSpec.createdAt >= 0 ? 1 : -1;
    result.sort((a, b) => (new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()) * dir);
  }
  const start = skipCount || 0;
  return limitCount !== null && limitCount !== undefined
    ? result.slice(start, start + limitCount)
    : result.slice(start);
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
      if (pop.path === "reviewedBy" && copy.reviewedBy) {
        const rId = typeof copy.reviewedBy === "object" ? copy.reviewedBy._id : copy.reviewedBy;
        const found = store.users.get(String(rId));
        copy.reviewedBy = found ? cloneUser(found) : null;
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
      reviewedBy:
        typeof this.reviewedBy === "object" && this.reviewedBy
          ? this.reviewedBy._id
          : this.reviewedBy ?? null,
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
  originals.userExists = User.exists;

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

  User.exists = async (filter = {}) => {
    const found = Array.from(store.users.values()).find((u) => matchesFilter(u, filter));
    return found ? { _id: found._id } : null;
  };

  // Post mocks
  originals.postSave = Post.prototype.save;
  originals.postFind = Post.find;
  originals.postFindOne = Post.findOne;
  originals.postFindById = Post.findById;
  originals.postFindByIdAndDelete = Post.findByIdAndDelete;
  originals.postDeleteMany = Post.deleteMany;
  originals.postCountDocuments = Post.countDocuments;
  originals.postUpdateMany = Post.updateMany;

  let postTimestampTick = 0;

  Post.prototype.save = async function () {
    const id = String(this._id || new mongoose.Types.ObjectId());
    this._id = id;
    postTimestampTick += 1;
    const now = new Date(Date.now() + postTimestampTick * 1000).toISOString();
    const record = {
      _id: id,
      user_id: String(this.user_id),
      title: this.title,
      description: this.description,
      category: this.category || "Other",
      tags: Array.isArray(this.tags) ? [...this.tags] : [],
      source_url: this.source_url ?? "",
      portfolio_url: this.portfolio_url ?? "",
      credit: this.credit ?? "",
      status: this.status || "active",
      approve: this.approve || "pending",
      image: this.image,
      reviewedBy: this.reviewedBy ? String(this.reviewedBy) : null,
      reviewedAt: this.reviewedAt ?? null,
      rejectionReason: this.rejectionReason ?? "",
      isDeleted: Boolean(this.isDeleted),
      deletedAt: this.deletedAt ?? null,
      createdAt: this.createdAt ? new Date(this.createdAt).toISOString() : now,
      updatedAt: now,
    };
    store.posts.set(id, record);
    return hydratePost(record);
  };

  Post.find = (filter = {}) =>
    makeQuery((qState) => {
      const matched = Array.from(store.posts.values()).filter((p) => matchesFilter(p, filter));
      const paged = applySortAndSlice(matched, qState);
      return paged.map((p) => hydratePost(p, qState.populates));
    });

  Post.findOne = (filter = {}) =>
    makeQuery(({ populates }) => {
      const found = Array.from(store.posts.values()).find((p) => matchesFilter(p, filter));
      return found ? hydratePost(found, populates) : null;
    });

  Post.findById = (id) =>
    makeQuery(({ populates }) => {
      const found = store.posts.get(String(id));
      return found ? hydratePost(found, populates) : null;
    });

  Post.countDocuments = async (filter = {}) =>
    Array.from(store.posts.values()).filter((p) => matchesFilter(p, filter)).length;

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

  Post.updateMany = async (filter = {}, update = {}) => {
    let modifiedCount = 0;
    const setFields = update.$set || update;
    for (const [id, p] of Array.from(store.posts.entries())) {
      if (matchesFilter(p, filter)) {
        store.posts.set(id, { ...p, ...setFields, updatedAt: new Date().toISOString() });
        modifiedCount += 1;
      }
    }
    return { modifiedCount };
  };

  // Category mocks
  originals.categorySave = Category.prototype.save;
  originals.categoryFind = Category.find;
  originals.categoryFindOne = Category.findOne;
  originals.categoryFindById = Category.findById;
  originals.categoryFindByIdAndDelete = Category.findByIdAndDelete;
  originals.categoryCountDocuments = Category.countDocuments;

  const hydrateCategory = (raw) => {
    if (!raw) return null;
    const copy = { ...raw };
    copy.save = async function () {
      const stored = {
        ...this,
        updatedAt: new Date().toISOString(),
      };
      delete stored.save;
      delete stored.toObject;
      store.categories.set(String(this._id), stored);
      return this;
    };
    copy.toObject = () => {
      const obj = { ...copy };
      delete obj.save;
      delete obj.toObject;
      return obj;
    };
    return copy;
  };

  Category.prototype.save = async function () {
    const id = String(this._id || new mongoose.Types.ObjectId());
    this._id = id;
    const now = new Date().toISOString();
    const record = {
      _id: id,
      name: this.name,
      slug: this.slug,
      description: this.description ?? "",
      order: typeof this.order === "number" ? this.order : 0,
      isActive: this.isActive !== false,
      isDefault: Boolean(this.isDefault),
      createdAt: this.createdAt ? new Date(this.createdAt).toISOString() : now,
      updatedAt: now,
    };
    store.categories.set(id, record);
    return hydrateCategory(record);
  };

  Category.find = (filter = {}) =>
    makeQuery(() =>
      Array.from(store.categories.values())
        .filter((c) => matchesFilter(c, filter))
        .map((c) => hydrateCategory(c))
    );

  Category.findOne = (filter = {}) =>
    makeQuery(() => {
      const found = Array.from(store.categories.values()).find((c) =>
        matchesFilter(c, filter)
      );
      return found ? hydrateCategory(found) : null;
    });

  Category.findById = (id) =>
    makeQuery(() => {
      const found = store.categories.get(String(id));
      return found ? hydrateCategory(found) : null;
    });

  Category.findByIdAndDelete = async (id) => {
    const found = store.categories.get(String(id));
    if (!found) return null;
    store.categories.delete(String(id));
    return hydrateCategory(found);
  };

  Category.countDocuments = async (filter = {}) =>
    Array.from(store.categories.values()).filter((c) => matchesFilter(c, filter)).length;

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
  User.exists = originals.userExists;

  Post.prototype.save = originals.postSave;
  Post.find = originals.postFind;
  Post.findOne = originals.postFindOne;
  Post.findById = originals.postFindById;
  Post.findByIdAndDelete = originals.postFindByIdAndDelete;
  Post.deleteMany = originals.postDeleteMany;
  Post.countDocuments = originals.postCountDocuments;
  Post.updateMany = originals.postUpdateMany;

  Category.prototype.save = originals.categorySave;
  Category.find = originals.categoryFind;
  Category.findOne = originals.categoryFindOne;
  Category.findById = originals.categoryFindById;
  Category.findByIdAndDelete = originals.categoryFindByIdAndDelete;
  Category.countDocuments = originals.categoryCountDocuments;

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

const roomEmissions = [];

const createRoomMockIo = () => ({
  emit(event, data) {
    emittedEvents.push({ event, data });
  },
  to(room) {
    const exceptRooms = [];
    const chain = {
      except(excluded) {
        exceptRooms.push(excluded);
        return chain;
      },
      emit(event, data) {
        roomEmissions.push({ room, exceptRooms: [...exceptRooms], event, data });
        emittedEvents.push({ room, event, data });
      },
    };
    return chain;
  },
});

before(async () => {
  installModelMocks();
  setIOForTesting(createRoomMockIo());

  const app = createApp({ nodeEnv: "test", corsOrigins: "*" });
  server = createServer(app);
});

after(async () => {
  setIOForTesting(null);
  restoreModelMocks();
});

beforeEach(() => {
  store.users.clear();
  store.categories.clear();
  store.posts.clear();
  store.saves.clear();
  store.contacts.clear();
  emittedEvents.length = 0;
  roomEmissions.length = 0;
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

test("Post module Phases 1-3: visibility filtering, room-scoped sockets, re-approval on edit, detail endpoint, pagination, moderation metadata, and soft-delete restore", async () => {
  const admin = await signupAndPromoteAdmin("rady@picturepink.com");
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

  // 1. Alice submits a pending post -> room-scoped socket MUST NOT emit to public room
  roomEmissions.length = 0;
  const pending = (
    await api("/api/posts", {
      method: "POST",
      token: alice.token,
      body: {
        title: "Pending Sunset",
        description: "Waiting for review",
        image: "https://firebasestorage.googleapis.com/v0/b/demo/o/1.png",
      },
    })
  ).body.data;
  assert.equal(pending.approve, "pending");
  assert.equal(
    roomEmissions.some((e) => e.room === "public"),
    false,
    "Pending post must never be emitted to public socket room"
  );
  assert.ok(roomEmissions.some((e) => e.room === "admin" && e.event === "postCreated"));
  assert.ok(roomEmissions.some((e) => e.room === `user:${alice._id}` && e.event === "postCreated"));

  // 2. Public GET /api/posts hides pending posts; Admin sees them with creator email
  const publicFeedBefore = await api("/api/posts");
  assert.equal(publicFeedBefore.status, 200);
  assert.equal(publicFeedBefore.body.data.length, 0);

  const adminFeed = await api("/api/posts", { token: admin.token });
  assert.equal(adminFeed.status, 200);
  assert.equal(adminFeed.body.data.length, 1);
  assert.equal(adminFeed.body.data[0].user_id.email, "alice@example.com");

  // 3. GET /api/posts/:id hides pending post from non-owner (404), shows to owner & admin
  assert.equal((await api(`/api/posts/${pending._id}`)).status, 404);
  assert.equal((await api(`/api/posts/${pending._id}`, { token: bob.token })).status, 404);
  assert.equal((await api(`/api/posts/${pending._id}`, { token: alice.token })).status, 200);
  assert.equal((await api(`/api/posts/${pending._id}`, { token: admin.token })).status, 200);

  // 4. Admin approves -> emits to public room WITHOUT creator email, visible on GET /api/posts & /:id
  roomEmissions.length = 0;
  const approvedRes = await api(`/api/posts/${pending._id}`, {
    method: "PUT",
    token: admin.token,
    body: { approve: "approved" },
  });
  assert.equal(approvedRes.status, 200);
  assert.equal(approvedRes.body.data.approve, "approved");
  assert.ok(approvedRes.body.data.reviewedAt);
  assert.equal(approvedRes.body.data.reviewedBy._id, admin._id);

  const publicBroadcast = roomEmissions.find((e) => e.room === "public" && e.event === "postUpdated");
  assert.ok(publicBroadcast);
  assert.equal("email" in publicBroadcast.data.user_id, false);

  const publicFeedAfter = await api("/api/posts");
  assert.equal(publicFeedAfter.body.data.length, 1);
  assert.equal("email" in publicFeedAfter.body.data[0].user_id, false);

  const publicDetail = await api(`/api/posts/${pending._id}`);
  assert.equal(publicDetail.status, 200);
  assert.equal("email" in publicDetail.body.data.user_id, false);

  // 5. P0 Moderation bypass fix: toggling status alone keeps approval, editing content resets to pending
  const statusOnly = await api(`/api/posts/${pending._id}`, {
    method: "PUT",
    token: alice.token,
    body: { status: "inactive" },
  });
  assert.equal(statusOnly.status, 200);
  assert.equal(statusOnly.body.data.approve, "approved");
  assert.equal(statusOnly.body.data.status, "inactive");
  // Becoming inactive removes it from public room
  assert.ok(roomEmissions.some((e) => e.room === "public" && e.event === "postDeleted"));

  // Re-activate then edit title -> MUST reset approve back to pending!
  await api(`/api/posts/${pending._id}`, {
    method: "PUT",
    token: alice.token,
    body: { status: "active" },
  });
  roomEmissions.length = 0;
  const contentEdited = await api(`/api/posts/${pending._id}`, {
    method: "PUT",
    token: alice.token,
    body: { title: "Swapped Title After Approval" },
  });
  assert.equal(contentEdited.status, 200);
  assert.equal(contentEdited.body.data.approve, "pending");
  assert.equal(contentEdited.body.data.reviewedBy, null);
  assert.ok(roomEmissions.some((e) => e.room === "public" && e.event === "postDeleted"));

  // 6. Admin unapproves with rejectionReason -> persisted and cleared on re-approve
  const rejected = await api(`/api/posts/${pending._id}`, {
    method: "PUT",
    token: admin.token,
    body: { approve: "unapproved", rejectionReason: "Blurry photo, please re-upload" },
  });
  assert.equal(rejected.status, 200);
  assert.equal(rejected.body.data.rejectionReason, "Blurry photo, please re-upload");

  const reApproved = await api(`/api/posts/${pending._id}`, {
    method: "PUT",
    token: admin.token,
    body: { approve: "approved" },
  });
  assert.equal(reApproved.status, 200);
  assert.equal(reApproved.body.data.rejectionReason, "");

  // 7. Pagination, server-side search (?q=), and sorting
  const post2 = (
    await api("/api/posts", {
      method: "POST",
      token: admin.token,
      body: {
        title: "Cherry Blossom Garden",
        description: "Spring in Kyoto",
        approve: "approved",
        image: "https://firebasestorage.googleapis.com/v0/b/demo/o/2.png",
      },
    })
  ).body.data;
  const post3 = (
    await api("/api/posts", {
      method: "POST",
      token: admin.token,
      body: {
        title: "Ocean Horizon",
        description: "Deep blue waves",
        approve: "approved",
        image: "https://firebasestorage.googleapis.com/v0/b/demo/o/3.png",
      },
    })
  ).body.data;

  const page1 = await api("/api/posts?page=1&limit=2");
  assert.equal(page1.status, 200);
  assert.equal(page1.body.data.length, 2);
  assert.equal(page1.body.meta.total, 3);
  assert.equal(page1.body.meta.totalPages, 2);
  assert.equal(page1.body.meta.hasMore, true);

  const page2 = await api("/api/posts?page=2&limit=2");
  assert.equal(page2.body.data.length, 1);
  assert.equal(page2.body.meta.hasMore, false);

  const searchRes = await api("/api/posts?q=Kyoto");
  assert.equal(searchRes.status, 200);
  assert.equal(searchRes.body.data.length, 1);
  assert.equal(searchRes.body.data[0]._id, post2._id);

  const oldestFirst = await api("/api/posts?sort=oldest");
  assert.equal(oldestFirst.body.data[0]._id, pending._id);
  assert.equal(oldestFirst.body.data[2]._id, post3._id);

  // 8. Soft-delete hides post from GET and saves; Admin can restore; non-admin restore -> 403
  const delRes = await api(`/api/posts/${post3._id}`, {
    method: "DELETE",
    token: admin.token,
  });
  assert.equal(delRes.status, 200);
  assert.equal((await api(`/api/posts/${post3._id}`)).status, 404);
  assert.equal(store.posts.get(post3._id).isDeleted, true);

  // Cannot save a soft-deleted post
  const saveDeletedPost = await api("/api/saves", {
    method: "POST",
    token: bob.token,
    body: { user_id: bob._id, post_id: post3._id },
  });
  assert.equal(saveDeletedPost.status, 404);

  // Non-admin restore rejected with 403
  assert.equal(
    (await api(`/api/posts/${post3._id}/restore`, { method: "POST", token: alice.token })).status,
    403
  );

  // Admin restores deleted post -> back on public gallery
  const restored = await api(`/api/posts/${post3._id}/restore`, {
    method: "POST",
    token: admin.token,
  });
  assert.equal(restored.status, 200);
  assert.equal((await api(`/api/posts/${post3._id}`)).status, 200);

  // 9. Hardened URL & boundary validation
  const ssrfAttempt = await api("/api/posts", {
    method: "POST",
    token: alice.token,
    body: {
      title: "SSRF",
      description: "Internal host",
      image: "http://127.0.0.1:5000/secret.png",
    },
  });
  assert.equal(ssrfAttempt.status, 422);

  const tooLongTitle = await api("/api/posts", {
    method: "POST",
    token: alice.token,
    body: {
      title: "a".repeat(201),
      description: "Valid desc",
      image: "https://example.com/a.png",
    },
  });
  assert.equal(tooLongTitle.status, 422);

  const nonStringTitle = await api("/api/posts", {
    method: "POST",
    token: alice.token,
    body: {
      title: 12345,
      description: "Valid desc",
      image: "https://example.com/a.png",
    },
  });
  assert.equal(nonStringTitle.status, 400);
});

test("Posts categories, tags, attribution metadata, filtering, /meta endpoint, and re-approval", async () => {
  const admin = await signupAndPromoteAdmin("meta-admin@example.com");
  const creatorRes = await api("/api/auth/signup", {
    method: "POST",
    body: { name: "Mina Park", email: "mina-meta@example.com", password: "password123" },
  });
  const creator = creatorRes.body.data;

  // 1. Validation rejections: javascript: URL, private URL, >8 tags, invalid tag, invalid category
  const xssSource = await api("/api/posts", {
    method: "POST",
    token: creator.token,
    body: {
      title: "Bad Source",
      description: "Attempt XSS link",
      image: "https://example.com/ok.png",
      source_url: "javascript:alert(1)",
    },
  });
  assert.equal(xssSource.status, 422);

  const privatePortfolio = await api("/api/posts", {
    method: "POST",
    token: creator.token,
    body: {
      title: "Bad Portfolio",
      description: "Attempt localhost link",
      image: "https://example.com/ok.png",
      portfolio_url: "http://127.0.0.1:3000/me",
    },
  });
  assert.equal(privatePortfolio.status, 422);

  const tooManyTags = await api("/api/posts", {
    method: "POST",
    token: creator.token,
    body: {
      title: "Too Many Tags",
      description: "9 tags",
      image: "https://example.com/ok.png",
      tags: ["a", "b", "c", "d", "e", "f", "g", "h", "i"],
    },
  });
  assert.equal(tooManyTags.status, 422);

  const invalidTagChars = await api("/api/posts", {
    method: "POST",
    token: creator.token,
    body: {
      title: "Invalid Tag",
      description: "Has spaces and punctuation",
      image: "https://example.com/ok.png",
      tags: ["pastel", "bad tag!"],
    },
  });
  assert.equal(invalidTagChars.status, 422);

  const invalidCategory = await api("/api/posts", {
    method: "POST",
    token: creator.token,
    body: {
      title: "Invalid Category",
      description: "Not in enum",
      image: "https://example.com/ok.png",
      category: "SciFi",
    },
  });
  assert.equal(invalidCategory.status, 422);

  // 2. Create posts with normalized tags, category, credit, source_url, portfolio_url
  const p1Res = await api("/api/posts", {
    method: "POST",
    token: admin.token,
    body: {
      user_id: creator._id,
      title: "Blush Travertine",
      description: "Afternoon shadows",
      category: "Architecture",
      tags: [" #Pastel ", "Golden-Hour", "pastel", "concrete"],
      credit: "Mina Park · Fujifilm X-T5",
      source_url: "https://unsplash.com/photos/blush-1",
      portfolio_url: "https://minapark.studio",
      approve: "approved",
      image: "https://example.com/arch.png",
    },
  });
  assert.equal(p1Res.status, 201);
  assert.equal(p1Res.body.data.category, "Architecture");
  assert.deepEqual(p1Res.body.data.tags, ["pastel", "golden-hour", "concrete"]);
  assert.equal(p1Res.body.data.credit, "Mina Park · Fujifilm X-T5");
  assert.equal(p1Res.body.data.source_url, "https://unsplash.com/photos/blush-1");
  assert.equal(p1Res.body.data.portfolio_url, "https://minapark.studio");

  const p2Res = await api("/api/posts", {
    method: "POST",
    token: admin.token,
    body: {
      user_id: admin._id,
      title: "Morning Sakura",
      description: "Quiet petals",
      category: "Nature",
      tags: ["pastel", "sakura"],
      credit: "Leica Q3",
      approve: "approved",
      image: "https://example.com/nature.png",
    },
  });
  assert.equal(p2Res.status, 201);

  // Pending post must NOT be counted in /api/posts/meta
  await api("/api/posts", {
    method: "POST",
    token: creator.token,
    body: {
      title: "Pending Editorial",
      description: "Waiting review",
      category: "Editorial",
      tags: ["unlisted-tag"],
      image: "https://example.com/pending.png",
    },
  });

  // Legacy post without new fields must return safe defaults in DTO
  const legacyId = new mongoose.Types.ObjectId().toString();
  store.posts.set(legacyId, {
    _id: legacyId,
    user_id: creator._id,
    title: "Legacy Post",
    description: "Created before taxonomy feature",
    status: "active",
    approve: "approved",
    image: "https://example.com/legacy.png",
    isDeleted: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });

  const legacyGet = await api(`/api/posts/${legacyId}`);
  assert.equal(legacyGet.status, 200);
  assert.equal(legacyGet.body.data.category, "Other");
  assert.deepEqual(legacyGet.body.data.tags, []);
  assert.equal(legacyGet.body.data.source_url, "");
  assert.equal(legacyGet.body.data.portfolio_url, "");
  assert.equal(legacyGet.body.data.credit, "");

  // 3. Query filtering: ?category=, ?tag=, and ?q= matching tags/credit/category
  const byCategory = await api("/api/posts?category=Architecture");
  assert.equal(byCategory.status, 200);
  assert.equal(byCategory.body.data.length, 1);
  assert.equal(byCategory.body.data[0]._id, p1Res.body.data._id);

  const byTag = await api("/api/posts?tag=pastel");
  assert.equal(byTag.status, 200);
  assert.equal(byTag.body.data.length, 2);

  const byCreditQuery = await api("/api/posts?q=Fujifilm");
  assert.equal(byCreditQuery.status, 200);
  assert.equal(byCreditQuery.body.data.length, 1);
  assert.equal(byCreditQuery.body.data[0]._id, p1Res.body.data._id);

  const byTagQuery = await api("/api/posts?q=sakura");
  assert.equal(byTagQuery.status, 200);
  assert.equal(byTagQuery.body.data.length, 1);
  assert.equal(byTagQuery.body.data[0]._id, p2Res.body.data._id);

  const byUserAndTag = await api(`/api/posts/user/${creator._id}?tag=concrete`);
  assert.equal(byUserAndTag.status, 200);
  assert.equal(byUserAndTag.body.data.length, 1);

  // 4. GET /api/posts/meta returns category & tag counts for approved+active posts only
  const metaRes = await api("/api/posts/meta");
  assert.equal(metaRes.status, 200);
  const archCount = metaRes.body.data.categories.find((c) => c.name === "Architecture")?.count;
  const natureCount = metaRes.body.data.categories.find((c) => c.name === "Nature")?.count;
  const editorialCount = metaRes.body.data.categories.find((c) => c.name === "Editorial")?.count;
  const otherCount = metaRes.body.data.categories.find((c) => c.name === "Other")?.count;
  assert.equal(archCount, 1);
  assert.equal(natureCount, 1);
  assert.equal(editorialCount, 0); // pending post excluded
  assert.equal(otherCount, 1); // legacy post counted as Other
  assert.equal(metaRes.body.data.popularTags[0].tag, "pastel");
  assert.equal(metaRes.body.data.popularTags[0].count, 2);
  assert.equal(
    metaRes.body.data.popularTags.some((t) => t.tag === "unlisted-tag"),
    false
  );

  // 5. Non-admin editing tags/source_url on an approved post resets approve to "pending"
  const editMetaRes = await api(`/api/posts/${p1Res.body.data._id}`, {
    method: "PUT",
    token: creator.token,
    body: {
      tags: ["pastel", "edited-tag"],
      portfolio_url: "https://new-portfolio.example.com",
    },
  });
  assert.equal(editMetaRes.status, 200);
  assert.equal(editMetaRes.body.data.approve, "pending");
  assert.deepEqual(editMetaRes.body.data.tags, ["pastel", "edited-tag"]);
  assert.equal(editMetaRes.body.data.portfolio_url, "https://new-portfolio.example.com");
});

test("Dynamic Categories: admin CRUD, RBAC, post validation, rename cascade, hide, and safe delete reassignment", async () => {
  const admin = await signupAndPromoteAdmin("cat-admin@example.com");
  const userRes = await api("/api/auth/signup", {
    method: "POST",
    body: { name: "Creator", email: "cat-user@example.com", password: "password123" },
  });
  const creator = userRes.body.data;

  // 1. Public GET /api/categories auto-initializes default categories
  const initialList = await api("/api/categories");
  assert.equal(initialList.status, 200);
  assert.ok(initialList.body.data.length >= 8);
  const otherCategory = initialList.body.data.find((c) => c.slug === "other");
  assert.ok(otherCategory && otherCategory.isDefault === true);

  // 2. Non-admin cannot create/update/delete categories
  const nonAdminCreate = await api("/api/categories", {
    method: "POST",
    token: creator.token,
    body: { name: "Street Art" },
  });
  assert.equal(nonAdminCreate.status, 403);

  // 3. Reserved name 'All' rejected with 422
  const reservedAll = await api("/api/categories", {
    method: "POST",
    token: admin.token,
    body: { name: "All" },
  });
  assert.equal(reservedAll.status, 422);

  // 4. Admin creates new dynamic category "Street Art" -> 201 + socket event
  const createdCatRes = await api("/api/categories", {
    method: "POST",
    token: admin.token,
    body: {
      name: "Street Art",
      description: "Murals and urban photography",
      order: 10,
      isActive: true,
    },
  });
  assert.equal(createdCatRes.status, 201);
  assert.equal(createdCatRes.body.data.name, "Street Art");
  assert.equal(createdCatRes.body.data.slug, "street-art");
  assert.ok(emittedEvents.some((e) => e.event === "categoryCreated"));

  // Duplicate slug rejected with 409
  const duplicateCat = await api("/api/categories", {
    method: "POST",
    token: admin.token,
    body: { name: "  street  art " },
  });
  assert.equal(duplicateCat.status, 409);

  // 5. Post can use the newly created dynamic category
  const postInNewCat = await api("/api/posts", {
    method: "POST",
    token: admin.token,
    body: {
      user_id: creator._id,
      title: "Neon Mural",
      description: "Downtown alley wall",
      category: "street art",
      approve: "approved",
      image: "https://example.com/mural.png",
    },
  });
  assert.equal(postInNewCat.status, 201);
  assert.equal(postInNewCat.body.data.category, "Street Art");

  // 6. Renaming category cascades to existing posts
  const catId = createdCatRes.body.data._id;
  const renameRes = await api(`/api/categories/${catId}`, {
    method: "PUT",
    token: admin.token,
    body: { name: "Urban Art" },
  });
  assert.equal(renameRes.status, 200);
  assert.equal(renameRes.body.data.name, "Urban Art");
  assert.equal(renameRes.body.data.slug, "urban-art");
  assert.equal(renameRes.body.data.postCount, 1);

  const postAfterRename = await api(`/api/posts/${postInNewCat.body.data._id}`);
  assert.equal(postAfterRename.body.data.category, "Urban Art");

  // 7. Hiding a category removes it from public GET /api/categories, but Admin sees it with includeInactive=true
  const hideRes = await api(`/api/categories/${catId}`, {
    method: "PUT",
    token: admin.token,
    body: { isActive: false },
  });
  assert.equal(hideRes.status, 200);
  assert.equal(hideRes.body.data.isActive, false);

  const publicAfterHide = await api("/api/categories");
  assert.equal(
    publicAfterHide.body.data.some((c) => c._id === catId),
    false
  );

  const adminWithInactive = await api(
    "/api/categories?includeInactive=true&withCounts=true",
    { token: admin.token }
  );
  const hiddenEntry = adminWithInactive.body.data.find((c) => c._id === catId);
  assert.ok(hiddenEntry);
  assert.equal(hiddenEntry.isActive, false);
  assert.equal(hiddenEntry.postCount, 1);

  // 8. Protected default "Other" cannot be renamed, disabled, or deleted
  assert.equal(
    (
      await api(`/api/categories/${otherCategory._id}`, {
        method: "PUT",
        token: admin.token,
        body: { name: "Misc" },
      })
    ).status,
    400
  );
  assert.equal(
    (
      await api(`/api/categories/${otherCategory._id}`, {
        method: "PUT",
        token: admin.token,
        body: { isActive: false },
      })
    ).status,
    400
  );
  assert.equal(
    (
      await api(`/api/categories/${otherCategory._id}`, {
        method: "DELETE",
        token: admin.token,
      })
    ).status,
    400
  );

  // 9. Deleting "Urban Art" safely reassigns its post to "Other"
  const deleteCatRes = await api(`/api/categories/${catId}`, {
    method: "DELETE",
    token: admin.token,
  });
  assert.equal(deleteCatRes.status, 200);
  assert.equal(deleteCatRes.body.data.reassignedPosts, 1);
  assert.ok(emittedEvents.some((e) => e.event === "categoryDeleted"));

  const postAfterDelete = await api(`/api/posts/${postInNewCat.body.data._id}`);
  assert.equal(postAfterDelete.body.data.category, "Other");
});
