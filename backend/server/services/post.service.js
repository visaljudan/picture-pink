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
  MAX_CREDIT_LENGTH,
  POST_APPROVALS,
  POST_STATUSES,
  escapeRegex,
  isNonEmptyString,
  isValidExternalUrl,
  isValidImageUrl,
  isValidObjectId,
  normalizeString,
  normalizeTags,
  validateLength,
} from "../utils/validation.js";
import { categoryService } from "./category.service.js";
import { isAdmin, isOwnerOrAdmin } from "../utils/verify.js";
import { emitPostEvent } from "../utils/socketioFunctions.js";

const PUBLIC_CREATOR_SELECT = "name role profile_image";
const ADMIN_CREATOR_SELECT = "name email role profile_image createdAt updatedAt";
const REVIEWER_SELECT = "name role profile_image";
const MAX_PAGE_LIMIT = 100;
const DEFAULT_PAGE_LIMIT = 24;

const arraysEqual = (a = [], b = []) =>
  a.length === b.length && a.every((item, idx) => item === b[idx]);

const parseOptionalUrl = (value, fieldLabel) => {
  if (value === undefined || value === null) return "";
  if (typeof value !== "string") {
    throw new UnprocessableEntityError(
      `${fieldLabel} must be a valid public HTTP(S) URL (max 2048 characters).`
    );
  }
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (!isValidExternalUrl(trimmed)) {
    throw new UnprocessableEntityError(
      `${fieldLabel} must be a valid public HTTP(S) URL (max 2048 characters).`
    );
  }
  return trimmed;
};

const parseOptionalCredit = (value) => {
  if (value === undefined || value === null) return "";
  if (typeof value !== "string") {
    throw new UnprocessableEntityError(
      `Credit must be a string up to ${MAX_CREDIT_LENGTH} characters.`
    );
  }
  const trimmed = value.trim();
  if (trimmed.length > MAX_CREDIT_LENGTH) {
    throw new UnprocessableEntityError(
      `Credit must be up to ${MAX_CREDIT_LENGTH} characters.`
    );
  }
  return trimmed;
};

const parseListOptions = (query = {}, { allowStatusFilters = false } = {}) => {
  const filter = { isDeleted: { $ne: true } };

  const rawSearch = typeof query.q === "string" ? query.q.trim() : "";
  if (rawSearch) {
    const safeRegex = new RegExp(escapeRegex(rawSearch.slice(0, 100)), "i");
    filter.$or = [
      { title: { $regex: safeRegex } },
      { description: { $regex: safeRegex } },
      { category: { $regex: safeRegex } },
      { credit: { $regex: safeRegex } },
      { tags: { $regex: safeRegex } },
    ];
  }

  const rawTag = typeof query.tag === "string" ? query.tag.trim() : "";
  if (rawTag) {
    const cleanedTag = rawTag.replace(/^#+/, "").toLowerCase();
    if (cleanedTag) {
      filter.tags = cleanedTag;
    }
  }

  if (allowStatusFilters) {
    if (typeof query.status === "string" && POST_STATUSES.includes(query.status)) {
      filter.status = query.status;
    }
    if (typeof query.approve === "string" && POST_APPROVALS.includes(query.approve)) {
      filter.approve = query.approve;
    }
  }

  if (typeof query.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(query.date)) {
    const start = new Date(`${query.date}T00:00:00.000Z`);
    const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
    if (!Number.isNaN(start.getTime())) {
      filter.createdAt = { $gte: start, $lt: end };
    }
  }

  const sort = query.sort === "oldest" ? { createdAt: 1 } : { createdAt: -1 };

  const wantsPagination = query.page !== undefined || query.limit !== undefined;
  let pagination = null;
  if (wantsPagination) {
    const parsedPage = Number.parseInt(String(query.page ?? "1"), 10);
    const parsedLimit = Number.parseInt(
      String(query.limit ?? String(DEFAULT_PAGE_LIMIT)),
      10
    );
    const page = Number.isNaN(parsedPage) || parsedPage < 1 ? 1 : parsedPage;
    const limit =
      Number.isNaN(parsedLimit) || parsedLimit < 1
        ? DEFAULT_PAGE_LIMIT
        : Math.min(parsedLimit, MAX_PAGE_LIMIT);
    pagination = { page, limit, skip: (page - 1) * limit };
  }

  return { filter, sort, pagination };
};

export class PostService {
  async getAllPosts(actor = null, query = {}) {
    const callerIsAdmin = isAdmin(actor);
    const { filter, sort, pagination } = parseListOptions(query, {
      allowStatusFilters: callerIsAdmin,
    });

    const resolvedCategoryFilter = await categoryService.resolveFilterCategory(
      query.category
    );
    if (resolvedCategoryFilter) {
      filter.category = resolvedCategoryFilter;
    }

    if (!callerIsAdmin) {
      filter.approve = "approved";
      filter.status = "active";
    }

    const userSelect = callerIsAdmin ? ADMIN_CREATOR_SELECT : PUBLIC_CREATOR_SELECT;
    let dbQuery = Post.find(filter)
      .populate("user_id", userSelect)
      .populate("reviewedBy", REVIEWER_SELECT)
      .sort(sort);

    let meta;
    if (pagination) {
      const total = await Post.countDocuments(filter);
      dbQuery = dbQuery.skip(pagination.skip).limit(pagination.limit);
      const totalPages = Math.max(1, Math.ceil(total / pagination.limit));
      meta = {
        total,
        page: pagination.page,
        limit: pagination.limit,
        totalPages,
        hasMore: pagination.page < totalPages,
      };
    }

    const posts = await dbQuery.lean();
    const formatted = posts.map((post) =>
      toPostResponse(post, { includeCreatorEmail: callerIsAdmin })
    );

    return { posts: formatted, meta };
  }

  async getPostsMeta() {
    const [activeCategoryNames, rows] = await Promise.all([
      categoryService.getActiveCategoryNames(),
      Post.find({
        isDeleted: { $ne: true },
        approve: "approved",
        status: "active",
      })
        .select("category tags")
        .lean(),
    ]);

    const activeSet = new Set(activeCategoryNames);
    const categoryCounts = new Map(activeCategoryNames.map((name) => [name, 0]));
    const tagCounts = new Map();

    for (const row of rows) {
      const cat = activeSet.has(row.category) ? row.category : "Other";
      categoryCounts.set(cat, (categoryCounts.get(cat) || 0) + 1);

      if (Array.isArray(row.tags)) {
        for (const tag of row.tags) {
          if (typeof tag === "string" && tag) {
            tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
          }
        }
      }
    }

    const categories = Array.from(categoryCounts.entries()).map(([name, count]) => ({
      name,
      count,
    }));

    const popularTags = Array.from(tagCounts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 20)
      .map(([tag, count]) => ({ tag, count }));

    return { categories, popularTags };
  }

  async getPostById(id, actor = null) {
    if (!isValidObjectId(id)) {
      throw new BadRequestError("Post ID is invalid");
    }

    const callerIsAdmin = isAdmin(actor);
    const post = await Post.findOne({ _id: id, isDeleted: { $ne: true } })
      .populate("user_id", callerIsAdmin ? ADMIN_CREATOR_SELECT : PUBLIC_CREATOR_SELECT)
      .populate("reviewedBy", REVIEWER_SELECT)
      .lean();

    if (!post) {
      throw new NotFoundError("Post not found!");
    }

    const ownerId = post.user_id?._id || post.user_id;
    const isPublic = post.approve === "approved" && post.status === "active";
    const privileged = isOwnerOrAdmin(actor, ownerId);

    if (!isPublic && !privileged) {
      throw new NotFoundError("Post not found!");
    }

    return toPostResponse(post, { includeCreatorEmail: callerIsAdmin });
  }

  async getPostsByUserId(userId, actor = null, query = {}) {
    if (!isValidObjectId(userId)) {
      throw new BadRequestError("User ID is invalid");
    }

    const userExists = await User.exists({ _id: userId });
    if (!userExists) {
      throw new NotFoundError("User not found!");
    }

    const canViewAllStatuses = isOwnerOrAdmin(actor, userId);
    const callerIsAdmin = isAdmin(actor);

    const { filter, sort, pagination } = parseListOptions(query, {
      allowStatusFilters: canViewAllStatuses,
    });

    const resolvedCategoryFilter = await categoryService.resolveFilterCategory(
      query.category
    );
    if (resolvedCategoryFilter) {
      filter.category = resolvedCategoryFilter;
    }

    filter.user_id = userId;
    if (!canViewAllStatuses) {
      filter.approve = "approved";
      filter.status = "active";
    }

    const userSelect = canViewAllStatuses ? ADMIN_CREATOR_SELECT : PUBLIC_CREATOR_SELECT;
    let dbQuery = Post.find(filter)
      .populate("user_id", userSelect)
      .populate("reviewedBy", REVIEWER_SELECT)
      .sort(sort);

    let meta;
    if (pagination) {
      const total = await Post.countDocuments(filter);
      dbQuery = dbQuery.skip(pagination.skip).limit(pagination.limit);
      const totalPages = Math.max(1, Math.ceil(total / pagination.limit));
      meta = {
        total,
        page: pagination.page,
        limit: pagination.limit,
        totalPages,
        hasMore: pagination.page < totalPages,
      };
    }

    const posts = await dbQuery.lean();
    const formatted = posts.map((post) =>
      toPostResponse(post, { includeCreatorEmail: callerIsAdmin || canViewAllStatuses })
    );

    return { posts: formatted, meta };
  }

  async createPost(
    {
      user_id,
      title,
      description,
      status,
      image,
      approve,
      category,
      tags,
      source_url,
      portfolio_url,
      credit,
    } = {},
    actor
  ) {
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
    if (!isValidImageUrl(image)) {
      throw new UnprocessableEntityError(
        "Image must be a valid public image URL (max 2048 characters)."
      );
    }

    const parsedTags = normalizeTags(tags);
    if (!parsedTags.valid) {
      throw new UnprocessableEntityError(parsedTags.error);
    }

    const resolvedSourceUrl = parseOptionalUrl(source_url, "Source URL");
    const resolvedPortfolioUrl = parseOptionalUrl(portfolio_url, "Portfolio URL");
    const resolvedCredit = parseOptionalCredit(credit);

    if (status !== undefined && !POST_STATUSES.includes(status)) {
      throw new UnprocessableEntityError(
        `Status must be one of: ${POST_STATUSES.join(", ")}.`
      );
    }

    let resolvedApprove = "pending";
    let reviewedBy = null;
    let reviewedAt = null;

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
      if (approve !== "pending") {
        reviewedBy = actor._id;
        reviewedAt = new Date();
      }
    }

    const resolvedCategory = await categoryService.resolveValidCategory(category);

    const user =
      String(actor._id) === targetUserId ? actor : await User.findById(targetUserId);

    if (!user) {
      throw new NotFoundError("User not found!");
    }

    const newPost = new Post({
      user_id: user._id,
      title: normalizeString(title),
      description: normalizeString(description),
      category: resolvedCategory,
      tags: parsedTags.tags,
      source_url: resolvedSourceUrl,
      portfolio_url: resolvedPortfolioUrl,
      credit: resolvedCredit,
      status: status ?? "active",
      approve: resolvedApprove,
      image: normalizeString(image),
      reviewedBy,
      reviewedAt,
      rejectionReason: "",
    });

    const savedPost = await newPost.save();
    await savedPost.populate([
      { path: "user_id", select: ADMIN_CREATOR_SELECT },
      { path: "reviewedBy", select: REVIEWER_SELECT },
    ]);

    emitPostEvent("postCreated", savedPost);

    return toPostResponse(savedPost, { includeCreatorEmail: true });
  }

  async updatePost(
    id,
    {
      title,
      description,
      image,
      status,
      approve,
      rejectionReason,
      category,
      tags,
      source_url,
      portfolio_url,
      credit,
    } = {},
    actor
  ) {
    if (!isValidObjectId(id)) {
      throw new BadRequestError("Post ID is invalid");
    }

    const post = await Post.findOne({ _id: id, isDeleted: { $ne: true } })
      .populate("user_id", ADMIN_CREATOR_SELECT)
      .populate("reviewedBy", REVIEWER_SELECT);

    if (!post) {
      throw new NotFoundError("Post not found!");
    }

    const ownerId = post.user_id?._id || post.user_id;
    if (!isOwnerOrAdmin(actor, ownerId)) {
      throw new ForbiddenError("You can only update your own posts.");
    }

    const wasPublic = post.approve === "approved" && post.status === "active";
    let contentChanged = false;

    if (title !== undefined) {
      if (!isNonEmptyString(title) || !validateLength(title, { min: 1, max: 200 })) {
        throw new UnprocessableEntityError("Title must be 1-200 characters.");
      }
      const nextTitle = normalizeString(title);
      if (nextTitle !== post.title) {
        post.title = nextTitle;
        contentChanged = true;
      }
    }

    if (description !== undefined) {
      if (
        !isNonEmptyString(description) ||
        !validateLength(description, { min: 1, max: 2000 })
      ) {
        throw new UnprocessableEntityError("Description must be 1-2000 characters.");
      }
      const nextDescription = normalizeString(description);
      if (nextDescription !== post.description) {
        post.description = nextDescription;
        contentChanged = true;
      }
    }

    if (image !== undefined && image !== null && image !== "") {
      if (!isValidImageUrl(image)) {
        throw new UnprocessableEntityError(
          "Image must be a valid public image URL (max 2048 characters)."
        );
      }
      const nextImage = normalizeString(image);
      if (nextImage !== post.image) {
        post.image = nextImage;
        contentChanged = true;
      }
    }

    if (category !== undefined) {
      const canonical = await categoryService.resolveValidCategory(category);
      if (canonical !== (post.category || "Other")) {
        post.category = canonical;
        contentChanged = true;
      }
    }

    if (tags !== undefined) {
      const parsedTags = normalizeTags(tags);
      if (!parsedTags.valid) {
        throw new UnprocessableEntityError(parsedTags.error);
      }
      const currentTags = Array.isArray(post.tags) ? post.tags : [];
      if (!arraysEqual(parsedTags.tags, currentTags)) {
        post.tags = parsedTags.tags;
        contentChanged = true;
      }
    }

    if (source_url !== undefined) {
      const nextSourceUrl = parseOptionalUrl(source_url, "Source URL");
      if (nextSourceUrl !== (post.source_url || "")) {
        post.source_url = nextSourceUrl;
        contentChanged = true;
      }
    }

    if (portfolio_url !== undefined) {
      const nextPortfolioUrl = parseOptionalUrl(portfolio_url, "Portfolio URL");
      if (nextPortfolioUrl !== (post.portfolio_url || "")) {
        post.portfolio_url = nextPortfolioUrl;
        contentChanged = true;
      }
    }

    if (credit !== undefined) {
      const nextCredit = parseOptionalCredit(credit);
      if (nextCredit !== (post.credit || "")) {
        post.credit = nextCredit;
        contentChanged = true;
      }
    }

    if (status !== undefined) {
      if (!POST_STATUSES.includes(status)) {
        throw new UnprocessableEntityError(
          `Status must be one of: ${POST_STATUSES.join(", ")}.`
        );
      }
      post.status = status;
    }

    if (approve !== undefined || rejectionReason !== undefined) {
      if (!isAdmin(actor)) {
        throw new ForbiddenError("Only administrators can update post approval status.");
      }
      if (approve !== undefined) {
        if (!POST_APPROVALS.includes(approve)) {
          throw new UnprocessableEntityError(
            `Approve status must be one of: ${POST_APPROVALS.join(", ")}.`
          );
        }
        post.approve = approve;
        post.reviewedBy = approve === "pending" ? null : actor._id;
        post.reviewedAt = approve === "pending" ? null : new Date();
        if (approve !== "unapproved") {
          post.rejectionReason = "";
        }
      }
      if (rejectionReason !== undefined) {
        if (typeof rejectionReason !== "string" || rejectionReason.trim().length > 500) {
          throw new UnprocessableEntityError(
            "Rejection reason must be a string up to 500 characters."
          );
        }
        post.rejectionReason =
          post.approve === "unapproved" ? normalizeString(rejectionReason) : "";
      }
    } else if (!isAdmin(actor) && contentChanged && post.approve !== "pending") {
      // Prevent moderation bypass: non-admin content edits return post to pending review
      post.approve = "pending";
      post.reviewedBy = null;
      post.reviewedAt = null;
      post.rejectionReason = "";
    }

    await post.save();
    await post.populate([
      { path: "user_id", select: ADMIN_CREATOR_SELECT },
      { path: "reviewedBy", select: REVIEWER_SELECT },
    ]);

    emitPostEvent("postUpdated", post, { wasPublic });

    return toPostResponse(post, { includeCreatorEmail: true });
  }

  async deletePost(id, actor) {
    if (!isValidObjectId(id)) {
      throw new BadRequestError("Post ID is invalid");
    }

    const post = await Post.findOne({ _id: id, isDeleted: { $ne: true } });
    if (!post) {
      throw new NotFoundError("Post not found");
    }

    if (!isOwnerOrAdmin(actor, post.user_id)) {
      throw new ForbiddenError("You can only delete your own posts.");
    }

    post.isDeleted = true;
    post.deletedAt = new Date();

    await Promise.all([
      post.save(),
      Save.deleteMany({ post_id: id }),
    ]);

    emitPostEvent("postDeleted", id);
  }

  async restorePost(id, actor) {
    if (!isAdmin(actor)) {
      throw new ForbiddenError("Only administrators can restore deleted posts.");
    }

    if (!isValidObjectId(id)) {
      throw new BadRequestError("Post ID is invalid");
    }

    const post = await Post.findOne({ _id: id, isDeleted: true });
    if (!post) {
      throw new NotFoundError("Deleted post not found");
    }

    post.isDeleted = false;
    post.deletedAt = null;
    await post.save();
    await post.populate([
      { path: "user_id", select: ADMIN_CREATOR_SELECT },
      { path: "reviewedBy", select: REVIEWER_SELECT },
    ]);

    emitPostEvent("postCreated", post);

    return toPostResponse(post, { includeCreatorEmail: true });
  }
}

export const postService = new PostService();
