import express from "express";
import {
  createPost,
  deletePost,
  getAllPosts,
  getAllPostsByUserID,
  updatePost,
} from "../controllers/posts.controller.js";
import { auth, optionalAuth } from "../utils/verify.js";

const postRouter = express.Router();

postRouter.get("/", getAllPosts);
postRouter.get("/user/:user_id", optionalAuth, getAllPostsByUserID);
postRouter.post("/", auth, createPost);
postRouter.put("/:id", auth, updatePost);
postRouter.delete("/:id", auth, deletePost);

export default postRouter;
