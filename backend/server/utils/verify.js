import jwt from "jsonwebtoken";
import { sendError } from "./response.js";
import { roleAdmin } from "../source.js";
import User from "../models/user.model.js";
import { requestContext } from "../core/context.js";

const extractBearerToken = (authHeader) => {
  if (typeof authHeader !== "string" || !authHeader.startsWith("Bearer ")) {
    return null;
  }
  const token = authHeader.slice(7).trim();
  if (!token || token === "undefined" || token === "null") {
    return null;
  }
  return token;
};

const verifyTokenAndLoadUser = async (token) => {
  if (!process.env.JWT_SECRET) {
    const err = new Error("JWT secret not configured");
    err.statusCode = 500;
    throw err;
  }

  const decoded = jwt.verify(token, process.env.JWT_SECRET, {
    algorithms: ["HS256"],
  });

  if (!decoded || !decoded.id) {
    const err = new Error("Invalid token payload");
    err.name = "JsonWebTokenError";
    throw err;
  }

  const user = await User.findById(decoded.id).select("+token");
  if (!user) {
    const err = new Error("User not found");
    err.code = "USER_NOT_FOUND";
    throw err;
  }

  // If the user explicitly signed out, stored token is set to null -> reject revoked session
  if (user.token === null) {
    const err = new Error("Session has been revoked");
    err.code = "TOKEN_REVOKED";
    throw err;
  }

  return user;
};

export const auth = async (req, res, next) => {
  const token = extractBearerToken(req.headers.authorization);

  if (!token) {
    return sendError(res, 401, "Unauthorized, no token provided", null, "UNAUTHORIZED");
  }

  try {
    const user = await verifyTokenAndLoadUser(token);
    req.user = user;
    req.token = token;

    const store = requestContext.getStore();
    if (store) {
      store.actorId = String(user._id);
    }

    return next();
  } catch (error) {
    if (error.statusCode === 500) {
      return sendError(res, 500, "Authentication service misconfigured", null, "CONFIG_ERROR");
    }
    if (error.code === "USER_NOT_FOUND") {
      return sendError(res, 401, "Unauthorized, user not found", null, "UNAUTHORIZED");
    }
    if (error.code === "TOKEN_REVOKED") {
      return sendError(res, 401, "Unauthorized, session has been revoked", null, "TOKEN_REVOKED");
    }
    if (error.name === "TokenExpiredError") {
      return sendError(res, 401, "Unauthorized, token expired", null, "TOKEN_EXPIRED");
    }
    return sendError(res, 401, "Unauthorized, invalid token", null, "INVALID_TOKEN");
  }
};

/**
 * Optional authentication middleware: attaches req.user if a valid Bearer token is present,
 * otherwise proceeds unauthenticated (req.user = null).
 */
export const optionalAuth = async (req, _res, next) => {
  const token = extractBearerToken(req.headers.authorization);
  req.user = null;

  if (!token) {
    return next();
  }

  try {
    const user = await verifyTokenAndLoadUser(token);
    req.user = user;
    req.token = token;

    const store = requestContext.getStore();
    if (store) {
      store.actorId = String(user._id);
    }
  } catch {
    req.user = null;
  }

  return next();
};

export const admin = (req, res, next) => {
  if (!req.user || req.user.role !== roleAdmin) {
    return sendError(res, 403, "Access denied. Insufficient permissions.", null, "FORBIDDEN");
  }
  return next();
};

export const isAdmin = (user) => Boolean(user && user.role === roleAdmin);

export const isOwnerOrAdmin = (user, ownerId) => {
  if (!user || !ownerId) return false;
  if (isAdmin(user)) return true;
  return String(user._id) === String(ownerId);
};
