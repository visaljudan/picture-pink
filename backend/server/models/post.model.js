import mongoose from "mongoose";

const postSchema = new mongoose.Schema(
  {
    user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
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
    },
  },
  { timestamps: true }
);

postSchema.index({ approve: 1, status: 1, createdAt: -1 });
postSchema.index({ user_id: 1, createdAt: -1 });

const Post = mongoose.model("Post", postSchema);

export default Post;
