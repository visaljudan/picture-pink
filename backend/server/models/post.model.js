import mongoose from "mongoose";
import {
  MAX_CATEGORY_NAME_LENGTH,
  MAX_CREDIT_LENGTH,
  MAX_URL_LENGTH,
} from "../utils/validation.js";

const postSchema = new mongoose.Schema(
  {
    user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2000,
    },
    category: {
      type: String,
      trim: true,
      maxlength: MAX_CATEGORY_NAME_LENGTH,
      default: "Other",
      index: true,
    },
    tags: {
      type: [String],
      default: [],
      index: true,
    },
    source_url: {
      type: String,
      trim: true,
      maxlength: MAX_URL_LENGTH,
      default: "",
    },
    portfolio_url: {
      type: String,
      trim: true,
      maxlength: MAX_URL_LENGTH,
      default: "",
    },
    credit: {
      type: String,
      trim: true,
      maxlength: MAX_CREDIT_LENGTH,
      default: "",
    },
    status: {
      type: String,
      required: true,
      enum: ["active", "inactive"],
      default: "active",
    },
    approve: {
      type: String,
      required: true,
      enum: ["approved", "unapproved", "pending"],
      default: "pending",
    },
    image: {
      type: String,
      required: true,
      trim: true,
      maxlength: MAX_URL_LENGTH,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
    rejectionReason: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },
    isDeleted: {
      type: Boolean,
      default: false,
    },
    deletedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

postSchema.index({ isDeleted: 1, approve: 1, status: 1, createdAt: -1 });
postSchema.index({ isDeleted: 1, approve: 1, status: 1, category: 1, createdAt: -1 });
postSchema.index({ isDeleted: 1, approve: 1, status: 1, tags: 1, createdAt: -1 });
postSchema.index({ isDeleted: 1, user_id: 1, createdAt: -1 });
postSchema.index({ isDeleted: 1, user_id: 1, approve: 1, status: 1, createdAt: -1 });
postSchema.index({ title: "text", description: "text", tags: "text", credit: "text" });

const Post = mongoose.model("Post", postSchema);

export default Post;
