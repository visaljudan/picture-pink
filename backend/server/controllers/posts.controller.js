import { postService } from "../services/post.service.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { sendSuccess } from "../utils/response.js";

export const getAllPosts = asyncHandler(async (req, res) => {
  const { posts, meta } = await postService.getAllPosts(req.user, req.query);
  return sendSuccess(
    res,
    200,
    posts.length > 0 ? "Posts found" : "No records found!",
    posts,
    meta
  );
});

export const getPostsMeta = asyncHandler(async (_req, res) => {
  const meta = await postService.getPostsMeta();
  return sendSuccess(res, 200, "Post metadata found", meta);
});

export const getPostById = asyncHandler(async (req, res) => {
  const post = await postService.getPostById(req.params.id, req.user);
  return sendSuccess(res, 200, "Post found", post);
});

export const getAllPostsByUserID = asyncHandler(async (req, res) => {
  const { posts, meta } = await postService.getPostsByUserId(
    req.params.user_id,
    req.user,
    req.query
  );
  return sendSuccess(
    res,
    200,
    posts.length > 0 ? "Posts found" : "No records found!",
    posts,
    meta
  );
});

export const createPost = asyncHandler(async (req, res) => {
  const post = await postService.createPost(req.body, req.user);
  return sendSuccess(res, 201, "Post created successfully", post);
});

export const updatePost = asyncHandler(async (req, res) => {
  const post = await postService.updatePost(req.params.id, req.body, req.user);
  return sendSuccess(res, 200, "Post updated successfully", post);
});

export const deletePost = asyncHandler(async (req, res) => {
  await postService.deletePost(req.params.id, req.user);
  return sendSuccess(res, 200, "Post deleted successfully");
});

export const restorePost = asyncHandler(async (req, res) => {
  const post = await postService.restorePost(req.params.id, req.user);
  return sendSuccess(res, 200, "Post restored successfully", post);
});
