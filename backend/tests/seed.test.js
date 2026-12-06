import test, { afterEach, beforeEach } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import bcryptjs from "bcryptjs";

process.env.NODE_ENV = "test";

import User from "../server/models/user.model.js";
import Category from "../server/models/category.model.js";
import Post from "../server/models/post.model.js";
import Save from "../server/models/save.model.js";
import Contact from "../server/models/contact.model.js";
import { seedDatabase } from "../server/seeds/seed.service.js";
import {
  getSeedUsers,
  SEED_CATEGORIES,
  SEED_CONTACTS,
  SEED_POSTS,
  SEED_SAVES,
} from "../server/seeds/seed.data.js";
import {
  POST_CATEGORIES,
  isValidEmail,
  isValidExternalUrl,
  isValidHttpUrl,
  isValidTag,
} from "../server/utils/validation.js";

const db = {
  categories: [],
  users: [],
  posts: [],
  saves: [],
  contacts: [],
};

const matches = (doc, filter = {}) =>
  Object.entries(filter).every(([k, v]) => String(doc[k]) === String(v));

const originals = {};

beforeEach(() => {
  db.categories = [];
  db.users = [];
  db.posts = [];
  db.saves = [];
  db.contacts = [];

  originals.categoryFindOne = Category.findOne;
  originals.categoryCreate = Category.create;
  originals.categoryDeleteMany = Category.deleteMany;

  originals.userFindOne = User.findOne;
  originals.userCreate = User.create;
  originals.userDeleteMany = User.deleteMany;

  originals.postFindOne = Post.findOne;
  originals.postCreate = Post.create;
  originals.postDeleteMany = Post.deleteMany;

  originals.saveFindOne = Save.findOne;
  originals.saveCreate = Save.create;
  originals.saveDeleteMany = Save.deleteMany;

  originals.contactFindOne = Contact.findOne;
  originals.contactCreate = Contact.create;
  originals.contactDeleteMany = Contact.deleteMany;

  Category.findOne = async (filter) => db.categories.find((c) => matches(c, filter)) || null;
  Category.create = async (doc) => {
    const record = { _id: new mongoose.Types.ObjectId().toString(), ...doc };
    db.categories.push(record);
    return record;
  };
  Category.deleteMany = async () => {
    db.categories = [];
    return { deletedCount: 0 };
  };

  User.findOne = async (filter) => db.users.find((u) => matches(u, filter)) || null;
  User.create = async (doc) => {
    const record = { _id: new mongoose.Types.ObjectId().toString(), ...doc };
    db.users.push(record);
    return record;
  };
  User.deleteMany = async () => {
    db.users = [];
    return { deletedCount: 0 };
  };

  Post.findOne = async (filter) => db.posts.find((p) => matches(p, filter)) || null;
  Post.create = async (doc) => {
    const record = { _id: new mongoose.Types.ObjectId().toString(), ...doc };
    db.posts.push(record);
    return record;
  };
  Post.deleteMany = async () => {
    db.posts = [];
    return { deletedCount: 0 };
  };

  Save.findOne = async (filter) => db.saves.find((s) => matches(s, filter)) || null;
  Save.create = async (doc) => {
    const record = { _id: new mongoose.Types.ObjectId().toString(), ...doc };
    db.saves.push(record);
    return record;
  };
  Save.deleteMany = async () => {
    db.saves = [];
    return { deletedCount: 0 };
  };

  Contact.findOne = async (filter) => db.contacts.find((c) => matches(c, filter)) || null;
  Contact.create = async (doc) => {
    const record = { _id: new mongoose.Types.ObjectId().toString(), ...doc };
    db.contacts.push(record);
    return record;
  };
  Contact.deleteMany = async () => {
    db.contacts = [];
    return { deletedCount: 0 };
  };
});

afterEach(() => {
  Category.findOne = originals.categoryFindOne;
  Category.create = originals.categoryCreate;
  Category.deleteMany = originals.categoryDeleteMany;

  User.findOne = originals.userFindOne;
  User.create = originals.userCreate;
  User.deleteMany = originals.userDeleteMany;

  Post.findOne = originals.postFindOne;
  Post.create = originals.postCreate;
  Post.deleteMany = originals.postDeleteMany;

  Save.findOne = originals.saveFindOne;
  Save.create = originals.saveCreate;
  Save.deleteMany = originals.saveDeleteMany;

  Contact.findOne = originals.contactFindOne;
  Contact.create = originals.contactCreate;
  Contact.deleteMany = originals.contactDeleteMany;
});

test("seed dataset contains valid emails, HTTP(S) image URLs, and balanced review states", () => {
  const users = getSeedUsers();
  assert.ok(users.some((u) => u.role === "Admin"));
  assert.ok(users.some((u) => u.role === "User"));
  for (const u of users) {
    assert.equal(isValidEmail(u.email), true);
    assert.equal(isValidHttpUrl(u.profile_image), true);
    assert.ok(u.password.length >= 6);
  }

  assert.ok(SEED_POSTS.some((p) => p.approve === "approved" && p.status === "active"));
  assert.ok(SEED_POSTS.some((p) => p.approve === "pending"));
  assert.ok(SEED_POSTS.some((p) => p.approve === "unapproved" && p.rejectionReason));
  assert.ok(SEED_POSTS.some((p) => p.status === "inactive"));
  for (const cat of SEED_CATEGORIES) {
    assert.ok(
      SEED_POSTS.some((p) => p.category === cat.name),
      `Expected at least one seeded post in category "${cat.name}"`
    );
  }
  for (const p of SEED_POSTS) {
    assert.equal(isValidHttpUrl(p.image), true);
    assert.ok(POST_CATEGORIES.includes(p.category), `Invalid seed category: ${p.category}`);
    assert.ok(Array.isArray(p.tags) && p.tags.length > 0 && p.tags.length <= 8);
    for (const tag of p.tags) {
      assert.equal(isValidTag(tag), true, `Invalid seed tag: ${tag}`);
    }
    if (p.source_url) {
      assert.equal(isValidExternalUrl(p.source_url), true);
    }
    if (p.portfolio_url) {
      assert.equal(isValidExternalUrl(p.portfolio_url), true);
    }
  }

  for (const c of SEED_CONTACTS) {
    assert.equal(isValidEmail(c.email), true);
  }
});

test("seedDatabase seeds all collections idempotently and hashes user passwords", async () => {
  const firstRun = await seedDatabase({ bcryptRounds: 4 });

  assert.equal(firstRun.categories.created, SEED_CATEGORIES.length);
  assert.equal(firstRun.categories.skipped, 0);
  assert.equal(firstRun.users.created, getSeedUsers().length);
  assert.equal(firstRun.users.skipped, 0);
  assert.equal(firstRun.posts.created, SEED_POSTS.length);
  assert.ok(db.posts.every((p) => POST_CATEGORIES.includes(p.category) && Array.isArray(p.tags)));
  const seededUnapproved = db.posts.find((p) => p.approve === "unapproved");
  assert.ok(seededUnapproved?.rejectionReason);
  assert.ok(seededUnapproved?.reviewedBy);
  assert.ok(seededUnapproved?.reviewedAt);
  assert.equal(firstRun.saves.created, SEED_SAVES.length);
  assert.equal(firstRun.contacts.created, SEED_CONTACTS.length);

  // Verify admin password is hashed properly
  const admin = db.users.find((u) => u.email === "admin@picturepink.com");
  assert.ok(admin);
  assert.notEqual(admin.password, "Admin@123");
  assert.equal(await bcryptjs.compare("Admin@123", admin.password), true);

  // Second run must be completely idempotent (0 created, all skipped)
  const secondRun = await seedDatabase({ bcryptRounds: 4 });
  assert.equal(secondRun.categories.created, 0);
  assert.equal(secondRun.categories.skipped, SEED_CATEGORIES.length);
  assert.equal(secondRun.users.created, 0);
  assert.equal(secondRun.users.skipped, getSeedUsers().length);
  assert.equal(secondRun.posts.created, 0);
  assert.equal(secondRun.posts.skipped, SEED_POSTS.length);
  assert.equal(secondRun.saves.created, 0);
  assert.equal(secondRun.saves.skipped, SEED_SAVES.length);
  assert.equal(secondRun.contacts.created, 0);
  assert.equal(secondRun.contacts.skipped, SEED_CONTACTS.length);
});

test("seedDatabase supports selective seeding, reset, and blocks reset in production", async () => {
  const categoriesOnly = await seedDatabase({ only: "categories" });
  assert.equal(categoriesOnly.categories.created, SEED_CATEGORIES.length);
  assert.equal(db.users.length, 0);
  assert.equal(db.posts.length, 0);

  const usersOnly = await seedDatabase({ only: "users", bcryptRounds: 4 });
  assert.equal(usersOnly.users.created, getSeedUsers().length);
  assert.equal(db.posts.length, 0);
  assert.equal(db.contacts.length, 0);

  // Reset in non-production clears and re-seeds cleanly
  const resetRun = await seedDatabase({ reset: true, bcryptRounds: 4 });
  assert.equal(resetRun.users.created, getSeedUsers().length);
  assert.equal(resetRun.posts.created, SEED_POSTS.length);

  // Reset in production is strictly rejected
  await assert.rejects(
    () => seedDatabase({ reset: true, env: { NODE_ENV: "production" } }),
    /Refusing to run destructive --reset seed in production/
  );
});
