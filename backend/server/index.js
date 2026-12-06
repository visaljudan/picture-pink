import { createServer } from "node:http";
import mongoose from "mongoose";
import { setAppShuttingDown, validateConfig } from "./config/env.js";
import { createApp } from "./app.js";
import { closeSocket, getIO, initSocket } from "./core/socket.js";
import { logger } from "./utils/logger.js";

const validation = validateConfig(process.env);
if (!validation.success) {
  console.error("Fatal configuration error: missing or invalid environment variables:");
  for (const err of validation.errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

const config = validation.config;
const app = createApp(config);
const httpServer = createServer(app);

export const io = initSocket(httpServer, config.corsOrigins);

let isShuttingDown = false;

export const gracefulShutdown = async (signal, exitCode = 0) => {
  if (isShuttingDown) return;
  isShuttingDown = true;
  setAppShuttingDown(true);

  logger.info(`Received ${signal}. Initiating graceful shutdown...`);

  const forceExitTimer = setTimeout(() => {
    logger.error("Graceful shutdown timed out after 15s. Forcing exit.");
    process.exit(exitCode || 1);
  }, 15_000);
  forceExitTimer.unref();

  try {
    if (config.shutdownDrainDelayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, config.shutdownDrainDelayMs));
    }

    if (httpServer.listening) {
      await new Promise((resolve, reject) => {
        httpServer.close((err) => (err ? reject(err) : resolve()));
      });
      logger.info("HTTP server closed cleanly.");
    }

    await closeSocket();

    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close(false);
      logger.info("MongoDB connection closed cleanly.");
    }

    clearTimeout(forceExitTimer);
    process.exit(exitCode);
  } catch (err) {
    logger.error("Failure during graceful shutdown", {
      message: err instanceof Error ? err.message : String(err),
      stack: err instanceof Error ? err.stack : undefined,
    });
    clearTimeout(forceExitTimer);
    process.exit(1);
  }
};

const startServer = async () => {
  try {
    await mongoose.connect(config.mongoUri, {
      maxPoolSize: 20,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
    });
    logger.info("Connected to MongoDB.");

    httpServer.listen(config.port, () => {
      logger.info(`Server is running on http://localhost:${config.port}`, {
        env: config.nodeEnv,
        port: config.port,
      });
    });
  } catch (err) {
    logger.error("Failed to start server", {
      message: err instanceof Error ? err.message : String(err),
      stack: err instanceof Error ? err.stack : undefined,
    });
    process.exit(1);
  }
};

if (!config.isTest) {
  process.on("SIGINT", () => void gracefulShutdown("SIGINT", 0));
  process.on("SIGTERM", () => void gracefulShutdown("SIGTERM", 0));

  process.on("uncaughtException", (err) => {
    logger.error("Fatal uncaught exception", { message: err.message, stack: err.stack });
    void gracefulShutdown("uncaughtException", 1);
  });

  process.on("unhandledRejection", (reason) => {
    const err = reason instanceof Error ? reason : new Error(String(reason));
    logger.error("Fatal unhandled rejection", { message: err.message, stack: err.stack });
    void gracefulShutdown("unhandledRejection", 1);
  });

  void startServer();
}

export { app, httpServer, getIO };
export default app;
