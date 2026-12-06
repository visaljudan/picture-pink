import bcryptjs from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/user.model.js";
import {
  BadRequestError,
  ConflictError,
  InternalServerError,
  UnauthorizedError,
  UnprocessableEntityError,
} from "../core/errors.js";
import { toAuthUser } from "../utils/dto.js";
import {
  escapeRegex,
  isNonEmptyString,
  isValidEmail,
  isValidHttpUrl,
  normalizeEmail,
  normalizeString,
  validateLength,
} from "../utils/validation.js";
import { emitUserEvent } from "../utils/socketioFunctions.js";

const BCRYPT_ROUNDS = 10;

export class AuthService {
  signAuthToken(user) {
    if (!process.env.JWT_SECRET) {
      throw new InternalServerError("JWT secret not configured", "CONFIG_ERROR");
    }

    return jwt.sign(
      { id: String(user._id), role: user.role },
      process.env.JWT_SECRET,
      {
        algorithm: "HS256",
        expiresIn: process.env.JWT_EXPIRES_IN || "7d",
      }
    );
  }

  async signup({ name, email, profile_image, password } = {}) {
    if (!isNonEmptyString(name) || !validateLength(name, { min: 1, max: 100 })) {
      throw new UnprocessableEntityError("Name is required and must be 1-100 characters.");
    }

    if (!isValidEmail(email)) {
      throw new UnprocessableEntityError("Invalid email address.");
    }

    if (typeof password !== "string" || password.length < 6 || password.length > 128) {
      throw new UnprocessableEntityError(
        "Password should be between 6 and 128 characters long."
      );
    }

    if (
      profile_image !== undefined &&
      profile_image !== null &&
      profile_image !== "" &&
      !isValidHttpUrl(profile_image)
    ) {
      throw new UnprocessableEntityError("Profile image must be a valid HTTP(S) URL.");
    }

    const normalizedEmail = normalizeEmail(email);

    const existingEmail = await User.findOne({
      email: { $regex: new RegExp(`^${escapeRegex(normalizedEmail)}$`, "i") },
    });

    if (existingEmail) {
      throw new ConflictError("Email is already in use.");
    }

    const hashedPassword = await bcryptjs.hash(password, BCRYPT_ROUNDS);

    const userPayload = {
      name: normalizeString(name),
      email: normalizedEmail,
      password: hashedPassword,
    };

    if (isNonEmptyString(profile_image)) {
      userPayload.profile_image = normalizeString(profile_image);
    }

    const newUser = new User(userPayload);
    const savedUser = await newUser.save();

    const tokenUser = this.signAuthToken(savedUser);
    savedUser.token = tokenUser;
    await savedUser.save();

    emitUserEvent("userCreated", savedUser);

    return toAuthUser(savedUser, tokenUser);
  }

  async signin({ email, password } = {}) {
    if (!isNonEmptyString(email)) {
      throw new BadRequestError("Email is required.");
    }

    if (typeof password !== "string" || password.length === 0) {
      throw new BadRequestError("Password is required.");
    }

    const normalizedEmail = normalizeEmail(email);

    const existingUser = await User.findOne({
      email: { $regex: new RegExp(`^${escapeRegex(normalizedEmail)}$`, "i") },
    }).select("+password +token");

    if (!existingUser) {
      throw new BadRequestError("User with this Email does not exist.");
    }

    const isPasswordValid = await bcryptjs.compare(password, existingUser.password);

    if (!isPasswordValid) {
      throw new UnauthorizedError("Incorrect password.");
    }

    const tokenUser = this.signAuthToken(existingUser);
    existingUser.token = tokenUser;
    await existingUser.save();

    return toAuthUser(existingUser, tokenUser);
  }

  async signout(user) {
    if (user) {
      user.token = null;
      await user.save();
    }
  }
}

export const authService = new AuthService();
