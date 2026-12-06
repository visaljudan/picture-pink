import Post from "../models/post.model.js";
import User from "../models/user.model.js";
import Save from "../models/save.model.js";
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
  UnprocessableEntityError,
} from "../core/errors.js";
import { toPostResponse } from "../utils/dto.js";
import {
  POST_APPROVALS,
  POST_STATUSES,
  isNonEmptyString,
  isValidHttpUrl,
  isValidObjectId,
  normalizeString,
  validateLength,
} from "../utils/validation.js";
import { isAdmin, isOwnerOrAdmin } from "../utils/verify.js";
import { emitPostEvent } from "../utils/socketioFunctions.js";

const PUBLIC_USER_SELECT = "name email role profile_image createdAt updatedAt";

export class PostService {
  async getAllPosts() {
    const posts = await Post.find()
      .populate("user_id", PUBLIC_USER_SELECT)
      .sort({ createdAt: -1 });

    return posts.map(toPostResponse);
  }

  async getPostsByUserId(userId, actor = null) {
    if (!isValidObjectId(userId)) {
      throw new BadRequestError("User ID is invalid");
    }

    const user = await User.findById(userId);
    if (!user) {
      throw new NotFoundError("User not found!");
    }

    const canViewAllStatuses = isOwnerOrAdmin(actor, user._id);
    const filter = canViewAllStatuses
      ? { user_id: user._id }
      : { user_id: user._id, approve: "approved", status: "active" };

    const posts = await Post.find(filter)
      .populate("user_id", PUBLIC_USER_SELECT)
      .sort({ createdAt: -1 });

    return posts.map(toPostResponse);
  }

  async createPost({ user_id, title, description, status, image, approve } = {}, actor) {
    const targetUserId =
      user_id !== undefined && user_id !== null && user_id !== ""
        ? String(user_id)
        : String(actor?._id || "");

    if (!isValidObjectId(targetUserId)) {
      throw new BadRequestError("User ID is invalid");
    }

    if (!isOwnerOrAdmin(actor, targetUserId)) {
      throw new ForbiddenError("You can only create posts for your own account.");
    }

    if (!isNonEmptyString(title)) {
      throw new BadRequestError("Title is required.");
    }
    if (!validateLength(title, { min: 1, max: 200 })) {
      throw new UnprocessableEntityError("Title must be 1-200 characters.");
    }

    if (!isNonEmptyString(description)) {
      throw new BadRequestError("Description is required.");
    }
    if (!validateLength(description, { min: 1, max: 2000 })) {
      throw new UnprocessableEntityError("Description must be 1-2000 characters.");
    }

    if (!isNonEmptyString(image)) {
      throw new BadRequestError("Image is required.");
    }
    if (!isValidHttpUrl(image)) {
      throw new UnprocessableEntityError("Image must be a valid HTTP(S) URL.");
    }

    if (status !== undefined && !POST_STATUSES.includes(status)) {
      throw new UnprocessableEntityError(
        `Status must be one of: ${POST_STATUSES.join(", ")}.`
      );
    }

    let resolvedApprove = "pending";
    if (approve !== undefined) {
      if (!isAdmin(actor)) {
        throw new ForbiddenError("Only administrators can set post approval status.");
      }
      if (!POST_APPROVALS.includes(approve)) {
        throw new UnprocessableEntityError(
          `Approve status must be one of: ${POST_APPROVALS.join(", ")}.`
        );
      }
      resolvedApprove = approve;
    }

    const user =
      String(actor._id) === targetUserId ? actor : await User.findById(targetUserId);

    if (!user) {
      throw new NotFoundError("User not found!");
    }

    const newPost = new Post({
      user_id: user._id,
      title: normalizeString(title),
      description: normalizeString(description),
      status: status ?? "active",
      approve: resolvedApprove,
      image: normalizeString(image),
    });

    const savedPost = await newPost.save();
    await savedPost.populate("user_id", PUBLIC_USER_SELECT);

    const formattedPost = toPostResponse(savedPost);
    emitPostEvent("postCreated", formattedPost);

    return formattedPost;
  }

  async updatePost(id, { title, description, image, status, approve } = {}, actor) {
    if (!isValidObjectId(id)) {
      throw new BadRequestError("Post ID is invalid");
    }

    const post = await Post.findById(id).populate("user_id", PUBLIC_USER_SELECT);
    if (!post) {
      throw new NotFoundError("Post not found!");
    }

    const ownerId = post.user_id?._id || post.user_id;
    if (!isOwnerOrAdmin(actor, ownerId)) {
      throw new ForbiddenError("You can only update your own posts.");
    }

    if (title !== undefined) {
      if (!isNonEmptyString(title) || !validateLength(title, { min: 1, max: 200 })) {
        throw new UnprocessableEntityError("Title must be 1-200 characters.");
      }
      post.title = normalizeString(title);
    }

    if (description !== undefined) {
      if (
        !isNonEmptyString(description) ||
        !validateLength(description, { min: 1, max: 2000 })
      ) {
        throw new UnprocessableEntityError("Description must be 1-2000 characters.");
      }
      post.description = normalizeString(description);
    }

    if (image !== undefined && image !== null && image !== "") {
      if (!isValidHttpUrl(image)) {
        throw new UnprocessableEntityError("Image must be a valid HTTP(S) URL.");
      }
      post.image = normalizeString(image);
    }

    if (status !== undefined) {
      if (!POST_STATUSES.includes(status)) {
        throw new UnprocessableEntityError(
          `Status must be one of: ${POST_STATUSES.join(", ")}.`
        );
      }
      post.status = status;
    }

    if (approve !== undefined) {
      if (!isAdmin(actor)) {
        throw new ForbiddenError("Only administrators can update post approval status.");
      }
      if (!POST_APPROVALS.includes(approve)) {
        throw new UnprocessableEntityError(
          `Approve status must be one of: ${POST_APPROVALS.join(", ")}.`
        );
      }
      post.approve = approve;
    }

    await post.save();

    const formattedPost = toPostResponse(post);
    emitPostEvent("postUpdated", formattedPost);

    return formattedPost;
  }

  async deletePost(id, actor) {
    if (!isValidObjectId(id)) {
      throw new BadRequestError("Post ID is invalid");
    }

    const post = await Post.findById(id);
    if (!post) {
      throw new NotFoundError("Post not found");
    }

    if (!isOwnerOrAdmin(actor, post.user_id)) {
      throw new ForbiddenError("You can only delete your own posts.");
    }

    await Promise.all([
      Post.findByIdAndDelete(id),
      Save.deleteMany({ post_id: id }),
    ]);

    emitPostEvent("postDeleted", id);
  }
}

export const postService = new PostService();
