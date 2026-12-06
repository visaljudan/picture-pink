import bcryptjs from "bcryptjs";
import User from "../models/user.model.js";
import Category from "../models/category.model.js";
import Post from "../models/post.model.js";
import Save from "../models/save.model.js";
import Contact from "../models/contact.model.js";
import { normalizeEmail } from "../utils/validation.js";
import {
  getSeedUsers,
  SEED_CATEGORIES,
  SEED_CONTACTS,
  SEED_POSTS,
  SEED_SAVES,
} from "./seed.data.js";

const DEFAULT_BCRYPT_ROUNDS = 10;

export const seedCategories = async ({ categories = SEED_CATEGORIES } = {}) => {
  let created = 0;
  let skipped = 0;

  for (const item of categories) {
    const existing = await Category.findOne({ slug: item.slug });
    if (existing) {
      skipped += 1;
      continue;
    }

    await Category.create({
      name: item.name,
      slug: item.slug,
      description: item.description || "",
      order: item.order ?? 0,
      isActive: item.isActive !== false,
      isDefault: Boolean(item.isDefault),
    });
    created += 1;
  }

  return { created, skipped };
};

export const seedUsers = async ({
  users = getSeedUsers(),
  bcryptRounds = DEFAULT_BCRYPT_ROUNDS,
} = {}) => {
  let created = 0;
  let skipped = 0;
  const userByEmail = new Map();

  for (const item of users) {
    const email = normalizeEmail(item.email);
    let existing = await User.findOne({ email });

    if (existing) {
      skipped += 1;
      userByEmail.set(email, existing);
      continue;
    }

    const hashedPassword = await bcryptjs.hash(item.password, bcryptRounds);
    const createdUser = await User.create({
      name: item.name,
      email,
      role: item.role,
      profile_image: item.profile_image,
      password: hashedPassword,
    });

    created += 1;
    userByEmail.set(email, createdUser);
  }

  return { created, skipped, userByEmail };
};

export const seedPosts = async ({
  posts = SEED_POSTS,
  userByEmail = new Map(),
} = {}) => {
  let created = 0;
  let skipped = 0;
  const postByTitle = new Map();

  const adminReviewer =
    Array.from(userByEmail.values()).find((u) => u?.role === "Admin") || null;

  for (const item of posts) {
    const authorEmail = normalizeEmail(item.authorEmail);
    let author = userByEmail.get(authorEmail);
    if (!author) {
      author = await User.findOne({ email: authorEmail });
      if (author) userByEmail.set(authorEmail, author);
    }

    if (!author) {
      skipped += 1;
      continue;
    }

    let existing = await Post.findOne({
      user_id: author._id,
      title: item.title,
    });

    if (existing) {
      skipped += 1;
      postByTitle.set(item.title, existing);
      continue;
    }

    const isReviewed = item.approve === "approved" || item.approve === "unapproved";

    const createdPost = await Post.create({
      user_id: author._id,
      title: item.title,
      description: item.description,
      category: item.category || "Other",
      tags: Array.isArray(item.tags) ? item.tags : [],
      source_url: item.source_url || "",
      portfolio_url: item.portfolio_url || "",
      credit: item.credit || "",
      status: item.status,
      approve: item.approve,
      reviewedBy: isReviewed && adminReviewer ? adminReviewer._id : null,
      reviewedAt: isReviewed ? new Date() : null,
      rejectionReason:
        item.approve === "unapproved" ? item.rejectionReason || "" : "",
      image: item.image,
    });

    created += 1;
    postByTitle.set(item.title, createdPost);
  }

  return { created, skipped, postByTitle };
};

export const seedSaves = async ({
  saves = SEED_SAVES,
  userByEmail = new Map(),
  postByTitle = new Map(),
} = {}) => {
  let created = 0;
  let skipped = 0;

  for (const item of saves) {
    const email = normalizeEmail(item.userEmail);
    let user = userByEmail.get(email);
    if (!user) {
      user = await User.findOne({ email });
      if (user) userByEmail.set(email, user);
    }

    let post = postByTitle.get(item.postTitle);
    if (!post) {
      post = await Post.findOne({ title: item.postTitle });
      if (post) postByTitle.set(item.postTitle, post);
    }

    if (!user || !post) {
      skipped += 1;
      continue;
    }

    const existing = await Save.findOne({
      user_id: user._id,
      post_id: post._id,
    });

    if (existing) {
      skipped += 1;
      continue;
    }

    await Save.create({
      user_id: user._id,
      post_id: post._id,
    });
    created += 1;
  }

  return { created, skipped };
};

export const seedContacts = async ({ contacts = SEED_CONTACTS } = {}) => {
  let created = 0;
  let skipped = 0;

  for (const item of contacts) {
    const email = normalizeEmail(item.email);
    const existing = await Contact.findOne({
      email,
      subject: item.subject,
    });

    if (existing) {
      skipped += 1;
      continue;
    }

    await Contact.create({
      name: item.name,
      email,
      subject: item.subject,
      message: item.message,
    });
    created += 1;
  }

  return { created, skipped };
};

/**
 * Orchestrates idempotent database seeding for Picture Pink.
 * Blocks destructive --reset in production environments.
 */
export const seedDatabase = async ({
  reset = false,
  only = null,
  env = process.env,
  bcryptRounds = DEFAULT_BCRYPT_ROUNDS,
} = {}) => {
  if (reset && env.NODE_ENV === "production") {
    throw new Error("Refusing to run destructive --reset seed in production.");
  }

  if (reset) {
    await Promise.all([
      Save.deleteMany({}),
      Post.deleteMany({}),
      Category.deleteMany({}),
      Contact.deleteMany({}),
      User.deleteMany({}),
    ]);
  }

  const summary = {
    categories: { created: 0, skipped: 0 },
    users: { created: 0, skipped: 0 },
    posts: { created: 0, skipped: 0 },
    saves: { created: 0, skipped: 0 },
    contacts: { created: 0, skipped: 0 },
  };

  if (only === "categories") {
    summary.categories = await seedCategories();
    return summary;
  }

  if (only === "users") {
    const { created, skipped } = await seedUsers({
      users: getSeedUsers(env),
      bcryptRounds,
    });
    summary.users = { created, skipped };
    return summary;
  }

  if (only === "contacts") {
    summary.contacts = await seedContacts();
    return summary;
  }

  summary.categories = await seedCategories();

  const userResult = await seedUsers({
    users: getSeedUsers(env),
    bcryptRounds,
  });
  summary.users = { created: userResult.created, skipped: userResult.skipped };

  const postResult = await seedPosts({ userByEmail: userResult.userByEmail });
  summary.posts = { created: postResult.created, skipped: postResult.skipped };

  if (only === "posts") {
    return summary;
  }

  summary.saves = await seedSaves({
    userByEmail: userResult.userByEmail,
    postByTitle: postResult.postByTitle,
  });

  summary.contacts = await seedContacts();

  return summary;
};
