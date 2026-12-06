import express from "express";
import { signin, signout, signup } from "../controllers/auth.controller.js";
import { auth } from "../utils/verify.js";
import { authRateLimiter } from "../middlewares/rate-limit.middleware.js";

const authRouter = express.Router();

authRouter.post("/signup", authRateLimiter, signup);
authRouter.post("/signin", authRateLimiter, signin);
authRouter.post("/signout", auth, signout);

export default authRouter;
