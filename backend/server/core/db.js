import mongoose from "mongoose";

const CACHE_KEY = "__picturePinkMongoPromise";

/**
 * Connects to MongoDB and caches the connection promise across warm serverless
 * invocations (e.g. Vercel Functions) while remaining safe for long-lived Node servers.
 */
export const connectDB = async (mongoUri) => {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (!mongoUri) {
    throw new Error("MONGO (or MONGO_URI) connection string is not configured.");
  }

  if (!globalThis[CACHE_KEY]) {
    globalThis[CACHE_KEY] = mongoose
      .connect(mongoUri, {
        maxPoolSize: 10,
        serverSelectionTimeoutMS: 5000,
        socketTimeoutMS: 45000,
      })
      .then((m) => m.connection)
      .catch((err) => {
        globalThis[CACHE_KEY] = null;
        throw err;
      });
  }

  return globalThis[CACHE_KEY];
};
