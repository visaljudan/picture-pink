import express from "express";
import {
  createPost,
  deletePost,
  getAllPosts,
  getAllPostsByUserID,
  getPostById,
  getPostsMeta,
  restorePost,
  updatePost,
} from "../controllers/posts.controller.js";
import { admin, auth, optionalAuth } from "../utils/verify.js";

const postRouter = express.Router();

postRouter.get("/", optionalAuth, getAllPosts);
postRouter.get("/meta", getPostsMeta);
postRouter.get("/user/:user_id", optionalAuth, getAllPostsByUserID);
postRouter.get("/:id", optionalAuth, getPostById);
postRouter.post("/", auth, createPost);
postRouter.put("/:id", auth, updatePost);
postRouter.delete("/:id", auth, deletePost);
postRouter.post("/:id/restore", auth, admin, restorePost);

export default postRouter;
