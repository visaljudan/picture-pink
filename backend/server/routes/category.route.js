import express from "express";
import {
  createCategory,
  deleteCategory,
  getCategories,
  updateCategory,
} from "../controllers/categories.controller.js";
import { admin, auth, optionalAuth } from "../utils/verify.js";

const categoryRouter = express.Router();

categoryRouter.get("/", optionalAuth, getCategories);
categoryRouter.post("/", auth, admin, createCategory);
categoryRouter.put("/:id", auth, admin, updateCategory);
categoryRouter.delete("/:id", auth, admin, deleteCategory);

export default categoryRouter;
