import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";

process.env.NODE_ENV = "test";

import {
  closeSocket,
  getIO,
  initSocket,
  setIOForTesting,
} from "../server/core/socket.js";
import {
  emitContactEvent,
  emitPostEvent,
  emitSaveEvent,
  emitUserEvent,
} from "../server/utils/socketioFunctions.js";

test("socket lifecycle initializes and closes cleanly", async () => {
  const httpServer = createServer();
  await new Promise((resolve) => httpServer.listen(0, "127.0.0.1", resolve));

  try {
    const io = initSocket(httpServer, "http://localhost:5173");
    assert.ok(io);
    assert.equal(getIO(), io);

    await closeSocket();
    assert.equal(getIO(), null);
  } finally {
    if (httpServer.listening) {
      await new Promise((resolve) => httpServer.close(resolve));
    }
  }
});

test("socket emitters sanitize payloads and emit string IDs for deletions", () => {
  const emitted = [];
  setIOForTesting({
    emit(event, data) {
      emitted.push({ event, data });
    },
  });

  try {
    const rawUser = {
      _id: "user-1",
      name: "Alice",
      email: "alice@example.com",
      role: "User",
      profile_image: "https://example.com/a.png",
      password: "hashed-secret-password",
      token: "secret-jwt-token",
    };

    emitUserEvent("userCreated", rawUser);
    emitUserEvent("userDeleted", "user-1");

    emitPostEvent("postCreated", {
      _id: "post-1",
      user_id: rawUser,
      title: "Pink Sunset",
      description: "Lovely view",
      status: "active",
      approve: "pending",
      image: "https://example.com/post.png",
    });
    emitPostEvent("postDeleted", "post-1");

    emitSaveEvent("saveCreated", {
      _id: "save-1",
      user_id: rawUser,
      post_id: {
        _id: "post-1",
        user_id: rawUser,
        title: "Pink Sunset",
        description: "Lovely view",
        status: "active",
        approve: "approved",
        image: "https://example.com/post.png",
      },
    });
    emitSaveEvent("saveDeleted", { _id: "save-1" });

    emitContactEvent("contactCreated", {
      _id: "contact-1",
      name: "Bob",
      email: "bob@example.com",
      subject: "Hello",
      message: "World",
      __v: 0,
    });
    emitContactEvent("contactDeleted", "contact-1");

    assert.equal(emitted.length, 8);

    // userCreated stripped password & token
    assert.equal(emitted[0].event, "userCreated");
    assert.equal("password" in emitted[0].data, false);
    assert.equal("token" in emitted[0].data, false);

    // userDeleted emits string id
    assert.deepEqual(emitted[1], { event: "userDeleted", data: "user-1" });

    // postCreated stripped nested author password & token
    assert.equal(emitted[2].event, "postCreated");
    assert.equal("password" in emitted[2].data.user_id, false);
    assert.equal("token" in emitted[2].data.user_id, false);

    // postDeleted emits string id
    assert.deepEqual(emitted[3], { event: "postDeleted", data: "post-1" });

    // saveCreated stripped nested user secrets
    assert.equal(emitted[4].event, "saveCreated");
    assert.equal("token" in emitted[4].data.user_id, false);
    assert.equal("password" in emitted[4].data.post_id.user_id, false);

    // saveDeleted emits string ID even if object passed
    assert.deepEqual(emitted[5], { event: "saveDeleted", data: "save-1" });

    // contactCreated strips __v
    assert.equal("__v" in emitted[6].data, false);
    assert.deepEqual(emitted[7], { event: "contactDeleted", data: "contact-1" });
  } finally {
    setIOForTesting(null);
  }
});
