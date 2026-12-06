import test from "node:test";
import assert from "node:assert/strict";

import {
  filterAndSortUsers,
  filterContacts,
  filterPosts,
  filterSaves,
  formatLocalDateKey,
  removeById,
  updateById,
  upsertById,
} from "../src/utils/filters.js";
import axiosInstance, {
  configureApiInterceptors,
  getApiErrorMessage,
} from "../src/api/axios.js";
import { performSignOut } from "../src/api/auth.js";
import userReducer, {
  clearError,
  signInFailure,
  signInStart,
  signInSuccess,
  signOutSuccess,
  updateSuccess,
} from "../src/app/user/userSlice.js";

test("upsertById, updateById, and removeById deduplicate and handle string or object IDs", () => {
  const initial = [
    { _id: "1", title: "First" },
    { _id: "2", title: "Second" },
  ];

  // Insert new item at front
  const inserted = upsertById(initial, { _id: "3", title: "Third" });
  assert.equal(inserted.length, 3);
  assert.equal(inserted[0]._id, "3");

  // Deduplicate existing item on upsert
  const deduped = upsertById(inserted, { _id: "2", title: "Second Updated" });
  assert.equal(deduped.length, 3);
  assert.equal(deduped.find((i) => i._id === "2").title, "Second Updated");

  // Update item
  const updated = updateById(initial, { _id: "1", title: "First Edited" });
  assert.equal(updated[0].title, "First Edited");

  // Remove by string ID and by object with _id
  assert.equal(removeById(initial, "1").length, 1);
  assert.equal(removeById(initial, { _id: "2" }).length, 1);
  assert.deepEqual(removeById(null, "1"), []);
});

test("filterPosts filters case-insensitively and safely handles missing user_id", () => {
  const sampleDate = "2026-05-10T10:00:00.000Z";
  const localKey = formatLocalDateKey(sampleDate);
  const posts = [
    {
      _id: "p1",
      title: "Pink Sunset",
      description: "Evening sky",
      status: "active",
      approve: "approved",
      user_id: { name: "Alice", email: "alice@example.com" },
      createdAt: sampleDate,
    },
    {
      _id: "p2",
      title: "Hidden Draft",
      description: "Work in progress",
      status: "inactive",
      approve: "pending",
      user_id: null,
      createdAt: "2026-05-11T10:00:00.000Z",
    },
  ];

  // Case-insensitive email search
  assert.equal(filterPosts(posts, { searchText: "ALICE@EXAMPLE" }).length, 1);
  // Safe when user_id is null
  assert.equal(filterPosts(posts, { searchText: "draft" }).length, 1);
  // Status + approve + date filters
  assert.equal(
    filterPosts(posts, {
      statusFilter: "active",
      approveFilter: "approved",
      selectedDate: localKey,
    }).length,
    1
  );
  assert.equal(filterPosts(posts, { approveFilter: "unapproved" }).length, 0);
});

test("filterSaves searches nested post fields and filters non-public posts", () => {
  const saves = [
    {
      _id: "s1",
      user_id: { _id: "u2", email: "saver@example.com" },
      post_id: {
        _id: "p1",
        title: "Cherry Blossom",
        description: "Spring bloom",
        status: "active",
        approve: "approved",
        user_id: { _id: "u1", name: "Author", email: "author@example.com" },
      },
      createdAt: "2026-05-10T10:00:00.000Z",
    },
    {
      _id: "s2",
      user_id: { _id: "u2", email: "saver@example.com" },
      post_id: {
        _id: "p2",
        title: "Pending Photo",
        description: "Not approved yet",
        status: "active",
        approve: "pending",
      },
      createdAt: "2026-05-10T10:00:00.000Z",
    },
    {
      _id: "s3",
      user_id: { _id: "u2" },
      post_id: null,
    },
  ];

  const byTitle = filterSaves(saves, { searchText: "BLOSSOM" });
  assert.equal(byTitle.length, 1);
  assert.equal(byTitle[0]._id, "s1");

  const byAuthor = filterSaves(saves, { searchText: "AUTHOR@EXAMPLE" });
  assert.equal(byAuthor.length, 1);

  assert.equal(filterSaves(saves, { searchText: "pending" }).length, 0);
});

test("filterAndSortUsers does not mutate input array and searches safely", () => {
  const original = [
    { _id: "2", name: "Bob", email: "bob@example.com", role: "User" },
    { _id: "1", name: "Alice", email: "alice@example.com", role: "Admin" },
  ];

  const result = filterAndSortUsers(original, { searchText: "" });
  assert.equal(result[0].role, "Admin");
  assert.equal(result[1].role, "User");
  // Original array order untouched
  assert.equal(original[0].role, "User");

  const searched = filterAndSortUsers(original, { searchText: "BOB" });
  assert.equal(searched.length, 1);
  assert.equal(searched[0]._id, "2");
});

test("filterContacts searches name, email, subject, and message case-insensitively", () => {
  const contacts = [
    {
      _id: "c1",
      name: "Jane Doe",
      email: "jane@example.com",
      subject: "Partnership",
      message: "Let us collaborate",
      createdAt: "2026-05-10T10:00:00.000Z",
    },
  ];

  assert.equal(filterContacts(contacts, { searchText: "COLLABORATE" }).length, 1);
  assert.equal(filterContacts(contacts, { searchText: "JANE" }).length, 1);
  assert.equal(filterContacts(contacts, { searchText: "nope" }).length, 0);
});

test("getApiErrorMessage extracts backend messages, timeouts, and fallbacks", () => {
  assert.equal(
    getApiErrorMessage({ response: { data: { message: "Invalid email" } } }),
    "Invalid email"
  );
  assert.equal(
    getApiErrorMessage({ code: "ECONNABORTED" }),
    "Request timed out. Please try again."
  );
  assert.equal(getApiErrorMessage(null, "Custom fallback"), "Custom fallback");
});

test("configureApiInterceptors injects Bearer token and clears session on 401 token errors", async () => {
  let unauthorizedCount = 0;
  const mockStore = {
    getState: () => ({
      user: { currentUser: { data: { token: "jwt-abc-123" } } },
    }),
  };

  const eject = configureApiInterceptors(mockStore, () => {
    unauthorizedCount += 1;
  });

  const originalAdapter = axiosInstance.defaults.adapter;

  try {
    // 1. Request interceptor attaches Authorization header
    let capturedAuth = null;
    axiosInstance.defaults.adapter = async (config) => {
      capturedAuth = config.headers.Authorization;
      return { data: { success: true }, status: 200, statusText: "OK", headers: {}, config };
    };
    await axiosInstance.get("/users");
    assert.equal(capturedAuth, "Bearer jwt-abc-123");

    // 2. 401 TOKEN_REVOKED on protected route triggers onUnauthorized
    axiosInstance.defaults.adapter = async (config) => {
      const err = new Error("Unauthorized");
      err.config = config;
      err.response = {
        status: 401,
        data: { errorCode: "TOKEN_REVOKED", message: "Session revoked" },
      };
      throw err;
    };
    await assert.rejects(() => axiosInstance.get("/saves/user/123"));
    assert.equal(unauthorizedCount, 1);

    // 3. 401 on /auth/signin does NOT trigger onUnauthorized
    await assert.rejects(() => axiosInstance.post("/auth/signin", {}));
    assert.equal(unauthorizedCount, 1);
  } finally {
    axiosInstance.defaults.adapter = originalAdapter;
    eject();
  }
});

test("performSignOut revokes server session and always clears client state", async () => {
  const dispatched = [];
  let navigatedTo = null;
  const originalAdapter = axiosInstance.defaults.adapter;

  try {
    let calledUrl = null;
    axiosInstance.defaults.adapter = async (config) => {
      calledUrl = config.url;
      throw new Error("Network offline");
    };

    await performSignOut(
      (action) => dispatched.push(action.type),
      (path) => {
        navigatedTo = path;
      }
    );

    assert.equal(calledUrl, "/auth/signout");
    assert.deepEqual(dispatched, ["user/signOutStart", "user/signOutSuccess"]);
    assert.equal(navigatedTo, "/");
  } finally {
    axiosInstance.defaults.adapter = originalAdapter;
  }
});

test("userSlice transitions auth state cleanly", () => {
  let state = userReducer(undefined, signInStart());
  assert.equal(state.loading, true);
  assert.equal(state.error, null);

  state = userReducer(state, signInSuccess({ data: { _id: "u1", name: "Alice" } }));
  assert.equal(state.loading, false);
  assert.equal(state.currentUser.data.name, "Alice");

  state = userReducer(state, updateSuccess({ data: { _id: "u1", name: "Alice 2" } }));
  assert.equal(state.currentUser.data.name, "Alice 2");

  state = userReducer(state, signInFailure("Bad credentials"));
  assert.equal(state.error, "Bad credentials");

  state = userReducer(state, clearError());
  assert.equal(state.error, null);

  state = userReducer(state, signOutSuccess());
  assert.equal(state.currentUser, null);
});
