import { categoryService } from "../services/category.service.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { sendSuccess } from "../utils/response.js";

export const getCategories = asyncHandler(async (req, res) => {
  const categories = await categoryService.listCategories(req.user, req.query);
  return sendSuccess(
    res,
    200,
    categories.length > 0 ? "Categories found" : "No categories found!",
    categories
  );
});

export const createCategory = asyncHandler(async (req, res) => {
  const category = await categoryService.createCategory(req.body, req.user);
  return sendSuccess(res, 201, "Category created successfully", category);
});

export const updateCategory = asyncHandler(async (req, res) => {
  const category = await categoryService.updateCategory(
    req.params.id,
    req.body,
    req.user
  );
  return sendSuccess(res, 200, "Category updated successfully", category);
});

export const deleteCategory = asyncHandler(async (req, res) => {
  const result = await categoryService.deleteCategory(req.params.id, req.user);
  return sendSuccess(res, 200, "Category deleted successfully", result);
});
