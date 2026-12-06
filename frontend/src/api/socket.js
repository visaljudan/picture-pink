import { io } from "socket.io-client";

const socketUrl = import.meta.env?.REACT_APP_SOCKET_IO || "http://localhost:5000";

const socket = io(socketUrl, {
  reconnectionAttempts: 10,
  reconnectionDelay: 1000,
  auth: {},
});

let lastSyncedToken = null;

/**
 * Keeps Socket.IO handshake credentials in sync with Redux auth state so the server
 * places this client into the appropriate public, user:<id>, and admin rooms.
 */
export const syncSocketAuth = (token) => {
  const normalized = typeof token === "string" && token.trim() ? token.trim() : null;
  if (normalized === lastSyncedToken) return;

  lastSyncedToken = normalized;
  socket.auth = normalized ? { token: normalized } : {};

  if (socket.connected) {
    socket.disconnect();
    socket.connect();
  }
};

socket.on("connect_error", () => {
  // Handled silently; Socket.IO will retry automatically with backoff
});

export default socket;
