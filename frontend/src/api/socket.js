import { io } from "socket.io-client";

const socketUrl = import.meta.env?.REACT_APP_SOCKET_IO || "http://localhost:5000";

const socket = io(socketUrl, {
  reconnectionAttempts: 10,
  reconnectionDelay: 1000,
});

socket.on("connect_error", () => {
  // Handled silently; Socket.IO will retry automatically with backoff
});

export default socket;
