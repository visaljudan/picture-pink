import express from "express";
import {
  createContacts,
  deleteContact,
  getAllContacts,
} from "../controllers/contact.controller.js";
import { admin, auth } from "../utils/verify.js";
import { contactRateLimiter } from "../middlewares/rate-limit.middleware.js";

const contactRouter = express.Router();

contactRouter.get("/", getAllContacts);
contactRouter.post("/", contactRateLimiter, createContacts);
contactRouter.delete("/:id", auth, admin, deleteContact);

export default contactRouter;
