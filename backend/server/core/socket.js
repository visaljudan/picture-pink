import { Server } from "socket.io";
import { parseCorsOrigins } from "../config/env.js";
import { logger } from "../utils/logger.js";

let ioInstance = null;

/**
 * Initializes Socket.IO attached to the HTTP server with configurable CORS.
 */
export const initSocket = (httpServer, corsOrigin = process.env.CORS_ORIGIN || "http://localhost:5173") => {
  const origin = Array.isArray(corsOrigin) ? corsOrigin : parseCorsOrigins(corsOrigin);

  ioInstance = new Server(httpServer, {
    cors: {
      origin,
      methods: ["GET", "POST", "PUT", "DELETE"],
      credentials: origin !== "*",
    },
  });

  ioInstance.on("connection", (socket) => {
    logger.debug("WebSocket client connected", { socketId: socket.id });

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
