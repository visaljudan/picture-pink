import mongoose from "mongoose";

const saveSchema = new mongoose.Schema(
  {
    user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    post_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Post",
      required: true,
      index: true,
    },
  },
  { timestamps: true }
);

saveSchema.index({ user_id: 1, post_id: 1 }, { unique: true });

const Save = mongoose.model("Save", saveSchema);

export default Save;
