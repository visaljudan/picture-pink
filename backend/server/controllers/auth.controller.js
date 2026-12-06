import { authService } from "../services/auth.service.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { sendSuccess } from "../utils/response.js";

export const signup = asyncHandler(async (req, res) => {
  const user = await authService.signup(req.body);
  return sendSuccess(res, 201, "User registered successfully", user);
});

export const signin = asyncHandler(async (req, res) => {
  const user = await authService.signin(req.body);
  return sendSuccess(res, 200, "User signed in successfully", user);
});

export const signout = asyncHandler(async (req, res) => {
  await authService.signout(req.user);
  return sendSuccess(res, 200, "User signed out successfully");
});
