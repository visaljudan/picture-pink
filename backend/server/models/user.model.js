import mongoose from "mongoose";
import { roleAdmin, roleUser } from "../source.js";

const DEFAULT_PROFILE_IMAGE =
  "https://images.vexels.com/content/147101/preview/instagram-profile-button-68a534.png";

const stripSensitiveFields = (_doc, ret) => {
  delete ret.password;
  delete ret.token;
  delete ret.__v;
  return ret;
};

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      maxlength: 254,
    },
    role: {
      type: String,
      enum: [roleUser, roleAdmin],
      default: roleUser,
    },
    profile_image: {
      type: String,
      trim: true,
      default: DEFAULT_PROFILE_IMAGE,
    },
    password: {
      type: String,
      required: true,
      select: false,
    },
    token: {
      type: String,
      default: null,
      select: false,
    },
  },
  {
    timestamps: true,
    toJSON: { transform: stripSensitiveFields },
    toObject: { transform: stripSensitiveFields },
  }
);

const User = mongoose.model("User", userSchema);

export default User;
