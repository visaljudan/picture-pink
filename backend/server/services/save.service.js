import User from "../models/user.model.js";
import Save from "../models/save.model.js";
import Post from "../models/post.model.js";
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from "../core/errors.js";
import { toSaveResponse } from "../utils/dto.js";
import { isValidObjectId } from "../utils/validation.js";
import { isOwnerOrAdmin } from "../utils/verify.js";
import { emitSaveEvent } from "../utils/socketioFunctions.js";

const PUBLIC_USER_SELECT = "name email role profile_image createdAt updatedAt";

export class SaveService {
  async getSavesByUserId(userId, actor) {
    if (!isValidObjectId(userId)) {
      throw new BadRequestError("User ID is invalid");
    }

    if (!isOwnerOrAdmin(actor, userId)) {
      throw new ForbiddenError("You can only view your own saved posts.");
    }

    const user = await User.findById(userId);
    if (!user) {
      throw new NotFoundError("User not found!");
    }

    const saves = await Save.find({ user_id: user._id })
      .populate("user_id", PUBLIC_USER_SELECT)
      .populate({
        path: "post_id",
        populate: { path: "user_id", select: PUBLIC_USER_SELECT },
      })
      .sort({ createdAt: -1 });

    return saves
      .filter((save) => save.post_id !== null && !save.post_id.isDeleted)
      .map(toSaveResponse);
  }

  async toggleSave({ user_id, post_id } = {}, actor) {
    const targetUserId =
      user_id !== undefined && user_id !== null && user_id !== ""
        ? String(user_id)
        : String(actor?._id || "");

    if (!isValidObjectId(targetUserId)) {
      throw new BadRequestError("User ID is invalid");
    }

    if (!isOwnerOrAdmin(actor, targetUserId)) {
      throw new ForbiddenError("You can only manage your own saved posts.");
    }

    if (!post_id) {
      throw new BadRequestError("Post ID is required");
    }

    if (!isValidObjectId(post_id)) {
      throw new BadRequestError("Post ID is invalid");
    }

    const [user, post] = await Promise.all([
      String(actor._id) === targetUserId ? actor : User.findById(targetUserId),
      Post.findById(post_id),
    ]);

    if (!user) {
      throw new NotFoundError("User not found!");
    }

    if (!post || post.isDeleted) {
      throw new NotFoundError("Post not found!");
    }

    const existingSave = await Save.findOneAndDelete({
      user_id: user._id,
      post_id: post._id,
    });

    if (existingSave) {
      emitSaveEvent("saveDeleted", String(existingSave._id));
      return {
        action: "deleted",
        save: toSaveResponse(existingSave),
      };
    }

    const newSave = new Save({
      user_id: user._id,
      post_id: post._id,
    });

    const savedSave = await newSave.save();
    await savedSave.populate([
      { path: "user_id", select: PUBLIC_USER_SELECT },
      {
        path: "post_id",
        populate: { path: "user_id", select: PUBLIC_USER_SELECT },
      },
    ]);

    const formattedSave = toSaveResponse(savedSave);
    emitSaveEvent("saveCreated", formattedSave);

    return {
      action: "created",
      save: formattedSave,
    };
  }
}

export const saveService = new SaveService();
