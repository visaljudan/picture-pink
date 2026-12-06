import mongoose from "mongoose";
import dotenv from "dotenv";
import { seedDatabase } from "../seeds/seed.service.js";

dotenv.config();

const mongoUri = (process.env.MONGO || process.env.MONGO_URI || "").trim();

if (!mongoUri) {
  console.error("Error: MONGO (or MONGO_URI) is not configured in .env.");
  process.exit(1);
}

const args = process.argv.slice(2);

if (args.includes("--help") || args.includes("-h")) {
  console.log("Picture Pink Database Seeder");
  console.log("Usage: node server/scripts/seed.js [options]");
  console.log("Options:");
  console.log("  --reset, -r     Clear collections before seeding (blocked in production)");
  console.log("  --categories    Seed dynamic categories only");
  console.log("  --users         Seed users only");
  console.log("  --posts         Seed categories, users, and posts");
  console.log("  --contacts      Seed contacts only");
  process.exit(0);
}

const reset = args.includes("--reset") || args.includes("-r");
const only = args.includes("--categories")
  ? "categories"
  : args.includes("--users")
    ? "users"
    : args.includes("--posts")
      ? "posts"
      : args.includes("--contacts")
        ? "contacts"
        : null;

const run = async () => {
  try {
    console.log("Connecting to MongoDB...");
    await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 5000,
    });
    console.log("Connected to MongoDB.");

    if (reset) {
      console.log("Reset flag enabled: clearing existing collections before seeding...");
    }

    const summary = await seedDatabase({ reset, only });

    console.log("Seeding completed:");
    console.log(
      `  Categories: ${summary.categories.created} created, ${summary.categories.skipped} skipped`
    );
    console.log(
      `  Users:      ${summary.users.created} created, ${summary.users.skipped} skipped`
    );
    console.log(
      `  Posts:      ${summary.posts.created} created, ${summary.posts.skipped} skipped`
    );
    console.log(
      `  Saves:      ${summary.saves.created} created, ${summary.saves.skipped} skipped`
    );
    console.log(
      `  Contacts:   ${summary.contacts.created} created, ${summary.contacts.skipped} skipped`
    );
    console.log("Demo accounts:");
    console.log(
      `  Admin: admin@picturepink.com / ${process.env.SEED_ADMIN_PASSWORD || "Admin@123"}`
    );
    console.log(
      `  User:  mina@picturepink.com  / ${process.env.SEED_USER_PASSWORD || "User@123"}`
    );
  } catch (error) {
    console.error("Seeding failed:", error.message || error);
    process.exitCode = 1;
  } finally {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close();
      console.log("Disconnected from MongoDB.");
    }
  }
};

void run();
