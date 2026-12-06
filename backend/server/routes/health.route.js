import express from "express";
import mongoose from "mongoose";
import { isAppShuttingDown } from "../config/env.js";
import { sendSuccess, sendError } from "../utils/response.js";

const healthRouter = express.Router();

const MONGO_STATES = {
  0: "disconnected",
  1: "connected",
  2: "connecting",
  3: "disconnecting",
};

const getHealthSnapshot = () => {
  const dbStateCode = mongoose.connection.readyState;
  const dbStatus = MONGO_STATES[dbStateCode] || "unknown";
  const shuttingDown = isAppShuttingDown();
  const isReady = !shuttingDown && dbStateCode === 1;
  const memory = process.memoryUsage();

  return {
    isReady,
    payload: {
      status: isReady ? "ok" : "degraded",
      shuttingDown,
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
      database: {
        status: dbStatus,
      },
      memory: {
        rssMB: Math.round(memory.rss / 1024 / 1024),
        heapUsedMB: Math.round(memory.heapUsed / 1024 / 1024),
      },
    },
  };
};

healthRouter.get("/", (_req, res) => {
  const { isReady, payload } = getHealthSnapshot();
  if (!isReady) {
    return sendError(res, 503, "Service degraded", payload, "SERVICE_UNAVAILABLE");
  }
  return sendSuccess(res, 200, "Service operational", payload);
});

healthRouter.get("/liveness", (_req, res) => {
  return sendSuccess(res, 200, "Service alive", {
    status: "alive",
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

healthRouter.get("/readiness", (_req, res) => {
  const { isReady, payload } = getHealthSnapshot();
  if (!isReady) {
    return sendError(res, 503, "Service not ready", payload, "SERVICE_NOT_READY");
  }
  return sendSuccess(res, 200, "Service ready", payload);
});

export default healthRouter;
