import { getIO } from "../core/socket.js";
import {
  toContactResponse,
  toPostResponse,
  toPublicUser,
  toSaveResponse,
} from "./dto.js";

const safeEmit = (event, data) => {
  const io = getIO();
  if (io && typeof io.emit === "function") {
    io.emit(event, data);
  }
};

export const emitUserEvent = (event, data) => {
  const payload =
    event === "userDeleted"
      ? String(data)
      : toPublicUser(data);
  safeEmit(event, payload);
};

export const emitPostEvent = (event, data) => {
  const payload =
    event === "postDeleted"
      ? String(data)
      : toPostResponse(data);
  safeEmit(event, payload);
};

export const emitSaveEvent = (event, data) => {
  const payload =
    event === "saveDeleted"
      ? typeof data === "object" && data !== null && "_id" in data
        ? String(data._id)
        : String(data)
      : toSaveResponse(data);
  safeEmit(event, payload);
};

export const emitContactEvent = (event, data) => {
  const payload =
    event === "contactDeleted"
      ? String(data)
      : toContactResponse(data);
  safeEmit(event, payload);
};
