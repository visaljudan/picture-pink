import bcryptjs from "bcryptjs";
import User from "../models/user.model.js";
import Post from "../models/post.model.js";
import Save from "../models/save.model.js";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnprocessableEntityError,
} from "../core/errors.js";
import { toAuthUser, toPublicUser } from "../utils/dto.js";
import {
  escapeRegex,
  isNonEmptyString,
  isValidEmail,
  isValidHttpUrl,
  isValidObjectId,
  normalizeEmail,
  normalizeString,
  validateLength,
} from "../utils/validation.js";
import { isOwnerOrAdmin } from "../utils/verify.js";
import { emitUserEvent } from "../utils/socketioFunctions.js";

const BCRYPT_ROUNDS = 10;

export class UserService {
  async getAllUsers() {
    const users = await User.find().sort({ createdAt: -1 });
    return users.map(toPublicUser);
  }

  async getUserById(id) {
    if (!isValidObjectId(id)) {
      throw new BadRequestError("User ID is invalid");
    }

    const user = await User.findById(id);
    if (!user) {
      throw new NotFoundError("User not found");
    }

    return toPublicUser(user);
  }

  async updateUserById(id, { name, email, profile_image, password } = {}, { actor, actorToken } = {}) {
    if (!isValidObjectId(id)) {
      throw new BadRequestError("User ID is invalid");
    }

    if (!isOwnerOrAdmin(actor, id)) {
      throw new ForbiddenError("You can only update your own account.");
    }

    const user = await User.findById(id).select("+password +token");
    if (!user) {
      throw new NotFoundError("User not found");
    }

    if (name !== undefined) {
      if (!isNonEmptyString(name) || !validateLength(name, { min: 1, max: 100 })) {
        throw new UnprocessableEntityError("Name must be between 1 and 100 characters.");
      }
      user.name = normalizeString(name);
    }

    if (email !== undefined && email !== "") {
      if (!isValidEmail(email)) {
        throw new UnprocessableEntityError("Invalid email address.");
      }
      const normalizedEmail = normalizeEmail(email);
      const existingEmail = await User.findOne({
        email: { $regex: new RegExp(`^${escapeRegex(normalizedEmail)}$`, "i") },
        _id: { $ne: id },
      });

      if (existingEmail) {
        throw new ConflictError("Email already exists");
      }
      user.email = normalizedEmail;
    }

    if (profile_image !== undefined && profile_image !== null && profile_image !== "") {
      if (!isValidHttpUrl(profile_image)) {
        throw new UnprocessableEntityError("Profile image must be a valid HTTP(S) URL.");
      }
      user.profile_image = normalizeString(profile_image);
    }

    if (password !== undefined && password !== "") {
      if (typeof password !== "string" || password.length < 6 || password.length > 128) {
        throw new UnprocessableEntityError(
          "Password should be between 6 and 128 characters long."
        );
      }
      user.password = await bcryptjs.hash(password, BCRYPT_ROUNDS);
    }

    await user.save();

    emitUserEvent("userUpdated", user);

    const isSelfUpdate = Boolean(actor && String(actor._id) === String(user._id));
    return isSelfUpdate
      ? toAuthUser(user, user.token || actorToken)
      : toPublicUser(user);
  }

  async deleteUserById(id) {
    if (!isValidObjectId(id)) {
      throw new BadRequestError("User ID is invalid");
    }

    const user = await User.findByIdAndDelete(id);
    if (!user) {
      throw new NotFoundError("User not found");
    }

    const userPosts = await Post.find({ user_id: id }).select("_id");
    const postIds = userPosts.map((post) => post._id);

    const saveDeleteFilter =
      postIds.length > 0
        ? { $or: [{ user_id: id }, { post_id: { $in: postIds } }] }
        : { user_id: id };

    await Promise.all([
      Save.deleteMany(saveDeleteFilter),
      Post.deleteMany({ user_id: id }),
    ]);

    emitUserEvent("userDeleted", id);
  }
}

export const userService = new UserService();
