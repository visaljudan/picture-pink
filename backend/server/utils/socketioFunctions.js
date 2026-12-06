import { getIO, SOCKET_ROOMS } from "../core/socket.js";
import {
  toCategoryResponse,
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

const emitToRoom = (room, event, data, { exceptRooms = [] } = {}) => {
  const io = getIO();
  if (!io) return;

  if (typeof io.to === "function") {
    let target = io.to(room);
    if (exceptRooms.length > 0 && typeof target.except === "function") {
      for (const excluded of exceptRooms) {
        target = target.except(excluded);
      }
    }
    if (target && typeof target.emit === "function") {
      target.emit(event, data);
      return;
    }
  }

  // Fallback for minimal test mocks that only expose io.emit()
  if (typeof io.emit === "function") {
    io.emit(event, data);
  }
};

const isPublicPost = (post) =>
  Boolean(post && post.approve === "approved" && post.status === "active");

const getPostOwnerId = (post) => {
  if (!post || !post.user_id) return null;
  return typeof post.user_id === "object" ? String(post.user_id._id) : String(post.user_id);
};

export const emitUserEvent = (event, data) => {
  const payload = event === "userDeleted" ? String(data) : toPublicUser(data);
  safeEmit(event, payload);
};

/**
 * Room-scoped post event emitter:
 * - Public posts (approved + active) are broadcast to the public room (without creator email)
 *   and to admin + owner rooms (with creator email for admin tables).
 * - Non-public posts (pending / unapproved / inactive) are emitted ONLY to admin + owner rooms.
 * - If a previously public post becomes non-public, public clients receive postDeleted so
 *   unapproved/inactive items vanish from public galleries in real time.
 */
export const emitPostEvent = (event, data, { wasPublic = false } = {}) => {
  const io = getIO();
  if (!io) return;

  if (event === "postDeleted") {
    const id = String(data);
    emitToRoom(SOCKET_ROOMS.PUBLIC, "postDeleted", id);
    return;
  }

  const ownerId = getPostOwnerId(data);
  const ownerRoom = ownerId ? SOCKET_ROOMS.userRoom(ownerId) : null;
  const adminPayload = toPostResponse(data, { includeCreatorEmail: true });
  const publicPayload = toPostResponse(data, { includeCreatorEmail: false });
  const currentlyPublic = isPublicPost(data);

  // If using a minimal mock without room routing, only emit public or admin-safe payload
  if (typeof io.to !== "function") {
    safeEmit(event, currentlyPublic ? publicPayload : adminPayload);
    return;
  }

  // Always notify admins and the post owner with full non-secret metadata
  emitToRoom(SOCKET_ROOMS.ADMIN, event, adminPayload);
  if (ownerRoom) {
    emitToRoom(ownerRoom, event, adminPayload, {
      exceptRooms: [SOCKET_ROOMS.ADMIN],
    });
  }

  const privilegedRooms = [SOCKET_ROOMS.ADMIN, ...(ownerRoom ? [ownerRoom] : [])];

  if (currentlyPublic) {
    emitToRoom(SOCKET_ROOMS.PUBLIC, event, publicPayload, {
      exceptRooms: privilegedRooms,
    });
  } else if (wasPublic) {
    // Transitioned from public -> private/pending/unapproved: remove from public clients
    emitToRoom(SOCKET_ROOMS.PUBLIC, "postDeleted", String(data._id), {
      exceptRooms: privilegedRooms,
    });
  }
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
  const payload = event === "contactDeleted" ? String(data) : toContactResponse(data);
  safeEmit(event, payload);
};

export const emitCategoryEvent = (event, data) => {
  const payload =
    event === "categoryDeleted" ? String(data) : toCategoryResponse(data);
  safeEmit(event, payload);
};
