import { Server } from "socket.io";
import jwt from "jsonwebtoken";
import { parseCorsOrigins } from "../config/env.js";
import { roleAdmin } from "../source.js";
import User from "../models/user.model.js";
import { logger } from "../utils/logger.js";

export const SOCKET_ROOMS = Object.freeze({
  PUBLIC: "public",
  ADMIN: "admin",
  userRoom: (userId) => `user:${String(userId)}`,
});

let ioInstance = null;

const extractSocketToken = (socket) => {
  const authToken = socket.handshake?.auth?.token;
  if (typeof authToken === "string" && authToken.trim() && authToken !== "undefined" && authToken !== "null") {
    return authToken.trim();
  }

  const authHeader = socket.handshake?.headers?.authorization;
  if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token && token !== "undefined" && token !== "null") {
      return token;
    }
  }

  return null;
};

/**
 * Resolves optional JWT credentials on Socket.IO handshake so authenticated users
 * join their private room and admins join the admin moderation room, while public
 * gallery visitors remain connected to the public room.
 */
export const authenticateSocket = async (socket) => {
  const token = extractSocketToken(socket);
  if (!token || !process.env.JWT_SECRET) {
    return null;
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: ["HS256"],
    });
    if (!decoded?.id) return null;

    const user = await User.findById(decoded.id).select("+token");
    if (!user || user.token === null) {
      return null;
    }
    return user;
  } catch {
    return null;
  }
};

/**
 * Initializes Socket.IO attached to the HTTP server with configurable CORS
 * and room-scoped access control.
 */
export const initSocket = (
  httpServer,
  corsOrigin = process.env.CORS_ORIGIN || "http://localhost:5173"
) => {
  const origin = Array.isArray(corsOrigin) ? corsOrigin : parseCorsOrigins(corsOrigin);

  ioInstance = new Server(httpServer, {
    cors: {
      origin,
      methods: ["GET", "POST", "PUT", "DELETE"],
      credentials: origin !== "*",
    },
  });

  ioInstance.use(async (socket, next) => {
    const user = await authenticateSocket(socket);
    socket.data = socket.data || {};
    socket.data.user = user;
    next();
  });

  ioInstance.on("connection", (socket) => {
    void socket.join(SOCKET_ROOMS.PUBLIC);

    const user = socket.data?.user;
    if (user?._id) {
      void socket.join(SOCKET_ROOMS.userRoom(user._id));
      if (user.role === roleAdmin) {
        void socket.join(SOCKET_ROOMS.ADMIN);
      }
    }

    logger.debug("WebSocket client connected", {
      socketId: socket.id,
      authenticated: Boolean(user?._id),
      role: user?.role || "Guest",
    });

    socket.on("disconnect", (reason) => {
      logger.debug("WebSocket client disconnected", { socketId: socket.id, reason });
    });
  });

  return ioInstance;
};

export const getIO = () => ioInstance;

export const setIOForTesting = (mockIo) => {
  ioInstance = mockIo;
};

export const closeSocket = async () => {
  if (!ioInstance) return;
  const serverToClose = ioInstance;
  ioInstance = null;
  await new Promise((resolve) => {
    serverToClose.close(() => resolve());
  });
  logger.info("Socket.IO server closed cleanly.");
};
