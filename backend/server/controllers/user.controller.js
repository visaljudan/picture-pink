import { userService } from "../services/user.service.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { sendSuccess } from "../utils/response.js";

export const getAllUsers = asyncHandler(async (_req, res) => {
  const users = await userService.getAllUsers();
  return sendSuccess(
    res,
    200,
    users.length > 0 ? "Users found" : "No records found!",
    users
  );
});

export const getUser = asyncHandler(async (req, res) => {
  const user = await userService.getUserById(req.params.id);
  return sendSuccess(res, 200, "User found", user);
});

export const updateUserById = asyncHandler(async (req, res) => {
  const user = await userService.updateUserById(req.params.id, req.body, {
    actor: req.user,
    actorToken: req.token,
  });
  return sendSuccess(res, 200, "User updated successfully", user);
});

export const deleteUserById = asyncHandler(async (req, res) => {
  await userService.deleteUserById(req.params.id);
  return sendSuccess(res, 200, "User deleted successfully");
});
