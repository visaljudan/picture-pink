import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "service-unit-test-secret-key-2026";

import {
  authService,
  categoryService,
  contactService,
  postService,
  saveService,
  userService,
} from "../server/services/index.js";
import { asyncHandler } from "../server/utils/asyncHandler.js";
import {
  BadRequestError,
  ForbiddenError,
  InternalServerError,
  UnprocessableEntityError,
} from "../server/core/errors.js";

const oid = () => new mongoose.Types.ObjectId().toString();

test("asyncHandler forwards rejected promises to Express next()", async () => {
  const boom = new Error("async failure");
  let forwarded = null;

  const wrapped = asyncHandler(async () => {
    throw boom;
  });

  await wrapped({}, {}, (err) => {
    forwarded = err;
  });

  assert.equal(forwarded, boom);
});

test("authService validates inputs, signs HS256 tokens, and clears token on signout", async () => {
  const token = authService.signAuthToken({ _id: oid(), role: "User" });
  assert.equal(typeof token, "string");
  assert.equal(token.split(".").length, 3);

  const prevSecret = process.env.JWT_SECRET;
  delete process.env.JWT_SECRET;
  try {
    assert.throws(
      () => authService.signAuthToken({ _id: oid(), role: "User" }),
      InternalServerError
    );
  } finally {
    process.env.JWT_SECRET = prevSecret;
  }

  await assert.rejects(
    () => authService.signup({ name: "", email: "a@b.com", password: "password123" }),
    UnprocessableEntityError
  );
  await assert.rejects(
    () => authService.signup({ name: "Alice", email: "bad", password: "password123" }),
    UnprocessableEntityError
  );
  await assert.rejects(
    () => authService.signup({ name: "Alice", email: "a@b.com", password: "123" }),
    UnprocessableEntityError
  );
  await assert.rejects(
    () =>
      authService.signup({
        name: "Alice",
        email: "a@b.com",
        password: "password123",
        profile_image: "javascript:alert(1)",
      }),
    UnprocessableEntityError
  );

  await assert.rejects(() => authService.signin({ email: "", password: "x" }), BadRequestError);
  await assert.rejects(
    () => authService.signin({ email: "a@b.com", password: "" }),
    BadRequestError
  );

  let saved = false;
  const mockUser = {
    token: "active-jwt",
    async save() {
      saved = true;
    },
  };
  await authService.signout(mockUser);
  assert.equal(mockUser.token, null);
  assert.equal(saved, true);
});

test("userService enforces ObjectId validation and self-or-admin ownership directly", async () => {
  await assert.rejects(() => userService.getUserById("bad-id"), BadRequestError);
  await assert.rejects(() => userService.deleteUserById("bad-id"), BadRequestError);

  const targetId = oid();
  const otherUser = { _id: oid(), role: "User" };
  await assert.rejects(
    () => userService.updateUserById(targetId, { name: "Hack" }, { actor: otherUser }),
    ForbiddenError
  );
});

test("postService enforces validation, ownership, and admin-only approval rules directly", async () => {
  const userId = oid();
  const otherId = oid();
  const regularUser = { _id: userId, role: "User" };

  await assert.rejects(() => postService.getPostsByUserId("bad-id"), BadRequestError);
  await assert.rejects(
    () => postService.updatePost("bad-id", { title: "X" }, regularUser),
    BadRequestError
  );
  await assert.rejects(() => postService.deletePost("bad-id", regularUser), BadRequestError);

  // Spoofed user_id rejected
  await assert.rejects(
    () =>
      postService.createPost(
        {
          user_id: otherId,
          title: "T",
          description: "D",
          image: "https://example.com/a.png",
        },
        regularUser
      ),
    ForbiddenError
  );

  // Non-admin setting approve rejected
  await assert.rejects(
    () =>
      postService.createPost(
        {
          user_id: userId,
          title: "T",
          description: "D",
          image: "https://example.com/a.png",
          approve: "approved",
        },
        regularUser
      ),
    ForbiddenError
  );

  // Invalid status / URL rejected
  await assert.rejects(
    () =>
      postService.createPost(
        {
          user_id: userId,
          title: "T",
          description: "D",
          image: "https://example.com/a.png",
          status: "archived",
        },
        regularUser
      ),
    UnprocessableEntityError
  );
  await assert.rejects(
    () =>
      postService.createPost(
        {
          user_id: userId,
          title: "T",
          description: "D",
          image: "ftp://example.com/a.png",
        },
        regularUser
      ),
    UnprocessableEntityError
  );
});

test("saveService enforces ownership and ID validation directly", async () => {
  const userId = oid();
  const otherId = oid();
  const regularUser = { _id: userId, role: "User" };

  await assert.rejects(
    () => saveService.getSavesByUserId("bad-id", regularUser),
    BadRequestError
  );
  await assert.rejects(
    () => saveService.getSavesByUserId(otherId, regularUser),
    ForbiddenError
  );
  await assert.rejects(
    () => saveService.toggleSave({ user_id: otherId, post_id: oid() }, regularUser),
    ForbiddenError
  );
  await assert.rejects(
    () => saveService.toggleSave({ user_id: userId, post_id: "" }, regularUser),
    BadRequestError
  );
  await assert.rejects(
    () => saveService.toggleSave({ user_id: userId, post_id: "bad-id" }, regularUser),
    BadRequestError
  );
});

test("contactService validates contact payload fields and deletion ID directly", async () => {
  await assert.rejects(
    () => contactService.createContact({ name: "", email: "a@b.com", subject: "S", message: "M" }),
    BadRequestError
  );
  await assert.rejects(
    () =>
      contactService.createContact({
        name: "Alice",
        email: "not-an-email",
        subject: "S",
        message: "M",
      }),
    UnprocessableEntityError
  );
  await assert.rejects(() => contactService.deleteContact("bad-id"), BadRequestError);
});

test("categoryService enforces admin-only access and ObjectId validation directly", async () => {
  const regularUser = { _id: oid(), role: "User" };
  const adminUser = { _id: oid(), role: "Admin" };

  await assert.rejects(
    () => categoryService.createCategory({ name: "Street" }, regularUser),
    ForbiddenError
  );
  await assert.rejects(
    () => categoryService.updateCategory(oid(), { name: "Street" }, regularUser),
    ForbiddenError
  );
  await assert.rejects(
    () => categoryService.deleteCategory(oid(), regularUser),
    ForbiddenError
  );
  await assert.rejects(
    () => categoryService.updateCategory("bad-id", { name: "Street" }, adminUser),
    BadRequestError
  );
  await assert.rejects(
    () => categoryService.deleteCategory("bad-id", adminUser),
    BadRequestError
  );
});
