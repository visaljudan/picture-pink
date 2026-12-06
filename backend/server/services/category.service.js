import Category from "../models/category.model.js";
import Post from "../models/post.model.js";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnprocessableEntityError,
} from "../core/errors.js";
import { toCategoryResponse } from "../utils/dto.js";
import {
  MAX_CATEGORY_DESCRIPTION_LENGTH,
  isValidCategoryName,
  isValidObjectId,
  normalizeString,
  slugifyCategory,
} from "../utils/validation.js";
import { isAdmin } from "../utils/verify.js";
import { emitCategoryEvent } from "../utils/socketioFunctions.js";

export const DEFAULT_CATEGORIES = Object.freeze([
  {
    name: "Photography",
    slug: "photography",
    description: "Everyday moments, street frames, and candid light studies.",
    order: 1,
    isActive: true,
    isDefault: false,
  },
  {
    name: "Editorial",
    slug: "editorial",
    description: "Curated visual stories, still life, and art-directed sets.",
    order: 2,
    isActive: true,
    isDefault: false,
  },
  {
    name: "Architecture",
    slug: "architecture",
    description: "Spaces, geometry, facades, and sculptural structures.",
    order: 3,
    isActive: true,
    isDefault: false,
  },
  {
    name: "Nature",
    slug: "nature",
    description: "Landscapes, botanicals, coastlines, and quiet horizons.",
    order: 4,
    isActive: true,
    isDefault: false,
  },
  {
    name: "Minimal",
    slug: "minimal",
    description: "Calm compositions with negative space and soft palettes.",
    order: 5,
    isActive: true,
    isDefault: false,
  },
  {
    name: "Illustration",
    slug: "illustration",
    description: "Digital art, editorial drawings, and graphic studies.",
    order: 6,
    isActive: true,
    isDefault: false,
  },
  {
    name: "Portrait",
    slug: "portrait",
    description: "Expressive human stories and intimate studio portraits.",
    order: 7,
    isActive: true,
    isDefault: false,
  },
  {
    name: "Other",
    slug: "other",
    description: "Uncategorized works and experimental visual pieces.",
    order: 99,
    isActive: true,
    isDefault: true,
  },
]);

const sortCategories = (list) =>
  [...list].sort(
    (a, b) =>
      (Number(a.order) || 0) - (Number(b.order) || 0) ||
      String(a.name || "").localeCompare(String(b.name || ""))
  );

export class CategoryService {
  async ensureDefaultCategories() {
    const existingCount = await Category.countDocuments({});
    if (existingCount > 0) return;

    for (const def of DEFAULT_CATEGORIES) {
      try {
        const exists = await Category.findOne({ slug: def.slug });
        if (!exists) {
          const doc = new Category(def);
          await doc.save();
        }
      } catch (err) {
        if (err?.code !== 11000) throw err;
      }
    }
  }

  async listCategories(actor = null, query = {}) {
    await this.ensureDefaultCategories();

    const callerIsAdmin = isAdmin(actor);
    const includeInactive =
      callerIsAdmin &&
      (query.includeInactive === true || query.includeInactive === "true");
    const withCounts =
      query.withCounts === true || query.withCounts === "true";

    const filter = includeInactive ? {} : { isActive: true };
    const rows = await Category.find(filter).sort({ order: 1, name: 1 }).lean();
    const sorted = sortCategories(rows);

    let countsByName = null;
    if (withCounts) {
      const postFilter = callerIsAdmin
        ? { isDeleted: { $ne: true } }
        : { isDeleted: { $ne: true }, approve: "approved", status: "active" };
      const postRows = await Post.find(postFilter).select("category").lean();
      countsByName = new Map();
      for (const post of postRows) {
        const cat = post.category || "Other";
        countsByName.set(cat, (countsByName.get(cat) || 0) + 1);
      }
    }

    return sorted.map((cat) =>
      toCategoryResponse(
        cat,
        countsByName ? { postCount: countsByName.get(cat.name) || 0 } : {}
      )
    );
  }

  async getActiveCategoryNames() {
    await this.ensureDefaultCategories();
    const rows = await Category.find({ isActive: true })
      .sort({ order: 1, name: 1 })
      .lean();
    return sortCategories(rows).map((c) => c.name);
  }

  async resolveValidCategory(input) {
    if (input === undefined || input === null || input === "") {
      return "Other";
    }
    if (typeof input !== "string") {
      throw new UnprocessableEntityError("Category must be a valid category name.");
    }

    const trimmed = input.trim();
    if (!trimmed) return "Other";

    await this.ensureDefaultCategories();
    const lower = trimmed.toLowerCase();
    const slug = slugifyCategory(trimmed);

    const activeCategories = await Category.find({ isActive: true }).lean();
    const match = activeCategories.find(
      (cat) => cat.name.toLowerCase() === lower || cat.slug === slug
    );

    if (!match) {
      const names = sortCategories(activeCategories).map((c) => c.name);
      throw new UnprocessableEntityError(
        `Category must be one of: ${names.join(", ")}.`
      );
    }

    return match.name;
  }

  async resolveFilterCategory(input) {
    if (typeof input !== "string") return "";
    const trimmed = input.trim();
    if (!trimmed || trimmed.toLowerCase() === "all") return "";

    await this.ensureDefaultCategories();
    const lower = trimmed.toLowerCase();
    const slug = slugifyCategory(trimmed);
    const categories = await Category.find({}).lean();
    const match = categories.find(
      (cat) => cat.name.toLowerCase() === lower || cat.slug === slug
    );
    return match ? match.name : trimmed;
  }

  async createCategory({ name, description = "", order, isActive = true } = {}, actor) {
    if (!isAdmin(actor)) {
      throw new ForbiddenError("Only administrators can manage categories.");
    }

    await this.ensureDefaultCategories();

    if (!isValidCategoryName(name)) {
      throw new UnprocessableEntityError(
        "Category name must be 1-50 characters (letters, numbers, spaces, &, /, ', -) and cannot be 'All'."
      );
    }

    const cleanName = normalizeString(name);
    const slug = slugifyCategory(cleanName);
    if (!slug) {
      throw new UnprocessableEntityError("Category name must contain letters or numbers.");
    }

    const duplicate = await Category.findOne({ slug });
    if (duplicate) {
      throw new ConflictError(`Category "${duplicate.name}" already exists.`);
    }

    if (description !== undefined && description !== null && typeof description !== "string") {
      throw new UnprocessableEntityError("Description must be a string.");
    }
    const cleanDescription = normalizeString(description || "");
    if (cleanDescription.length > MAX_CATEGORY_DESCRIPTION_LENGTH) {
      throw new UnprocessableEntityError(
        `Description must be up to ${MAX_CATEGORY_DESCRIPTION_LENGTH} characters.`
      );
    }

    let resolvedOrder;
    if (order !== undefined && order !== null && order !== "") {
      const parsed = Number(order);
      if (!Number.isInteger(parsed) || parsed < 0 || parsed > 9999) {
        throw new UnprocessableEntityError("Order must be an integer between 0 and 9999.");
      }
      resolvedOrder = parsed;
    } else {
      const existing = await Category.find({ isDefault: { $ne: true } }).lean();
      const maxOrder = existing.reduce(
        (max, item) => Math.max(max, Number(item.order) || 0),
        0
      );
      resolvedOrder = maxOrder + 1;
    }

    if (typeof isActive !== "boolean") {
      throw new UnprocessableEntityError("isActive must be a boolean.");
    }

    const doc = new Category({
      name: cleanName,
      slug,
      description: cleanDescription,
      order: resolvedOrder,
      isActive,
      isDefault: false,
    });

    const saved = await doc.save();
    emitCategoryEvent("categoryCreated", saved);
    return toCategoryResponse(saved, { postCount: 0 });
  }

  async updateCategory(id, { name, description, order, isActive } = {}, actor) {
    if (!isAdmin(actor)) {
      throw new ForbiddenError("Only administrators can manage categories.");
    }

    if (!isValidObjectId(id)) {
      throw new BadRequestError("Category ID is invalid");
    }

    await this.ensureDefaultCategories();

    const category = await Category.findById(id);
    if (!category) {
      throw new NotFoundError("Category not found!");
    }

    const oldName = category.name;

    if (name !== undefined) {
      if (!isValidCategoryName(name)) {
        throw new UnprocessableEntityError(
          "Category name must be 1-50 characters (letters, numbers, spaces, &, /, ', -) and cannot be 'All'."
        );
      }
      const cleanName = normalizeString(name);
      const nextSlug = slugifyCategory(cleanName);
      if (!nextSlug) {
        throw new UnprocessableEntityError("Category name must contain letters or numbers.");
      }

      if (category.isDefault && cleanName !== category.name) {
        throw new BadRequestError("The default 'Other' category cannot be renamed.");
      }

      if (nextSlug !== category.slug) {
        const duplicate = await Category.findOne({ slug: nextSlug });
        if (duplicate && String(duplicate._id) !== String(category._id)) {
          throw new ConflictError(`Category "${duplicate.name}" already exists.`);
        }
      }

      category.name = cleanName;
      category.slug = nextSlug;
    }

    if (description !== undefined) {
      if (description !== null && typeof description !== "string") {
        throw new UnprocessableEntityError("Description must be a string.");
      }
      const cleanDescription = normalizeString(description || "");
      if (cleanDescription.length > MAX_CATEGORY_DESCRIPTION_LENGTH) {
        throw new UnprocessableEntityError(
          `Description must be up to ${MAX_CATEGORY_DESCRIPTION_LENGTH} characters.`
        );
      }
      category.description = cleanDescription;
    }

    if (order !== undefined && order !== null && order !== "") {
      const parsed = Number(order);
      if (!Number.isInteger(parsed) || parsed < 0 || parsed > 9999) {
        throw new UnprocessableEntityError("Order must be an integer between 0 and 9999.");
      }
      category.order = parsed;
    }

    if (isActive !== undefined) {
      if (typeof isActive !== "boolean") {
        throw new UnprocessableEntityError("isActive must be a boolean.");
      }
      if (category.isDefault && !isActive) {
        throw new BadRequestError("The default 'Other' category cannot be disabled.");
      }
      category.isActive = isActive;
    }

    await category.save();

    if (oldName !== category.name) {
      await Post.updateMany({ category: oldName }, { $set: { category: category.name } });
    }

    const postCount = await Post.countDocuments({
      isDeleted: { $ne: true },
      category: category.name,
    });

    emitCategoryEvent("categoryUpdated", category);
    return toCategoryResponse(category, { postCount });
  }

  async deleteCategory(id, actor) {
    if (!isAdmin(actor)) {
      throw new ForbiddenError("Only administrators can manage categories.");
    }

    if (!isValidObjectId(id)) {
      throw new BadRequestError("Category ID is invalid");
    }

    await this.ensureDefaultCategories();

    const category = await Category.findById(id);
    if (!category) {
      throw new NotFoundError("Category not found!");
    }

    if (category.isDefault || category.slug === "other") {
      throw new BadRequestError("The default 'Other' category cannot be deleted.");
    }

    const updateResult = await Post.updateMany(
      { category: category.name },
      { $set: { category: "Other" } }
    );

    await Category.findByIdAndDelete(id);
    emitCategoryEvent("categoryDeleted", id);

    return {
      _id: String(id),
      reassignedPosts: updateResult?.modifiedCount || 0,
    };
  }
}

export const categoryService = new CategoryService();
