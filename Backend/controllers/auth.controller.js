import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { generateToken } from "../utils/generateToken.js";
import { User } from "../models/User.js";
import {
  optionalString,
  requirePlainObject,
  requireString,
} from "../utils/validate.js";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const requireEmail = (value) => {
  const email = requireString(value, "email", { max: 200 }).toLowerCase();
  if (!EMAIL_RE.test(email)) throw new ApiError(400, "Invalid email");
  return email;
};

const requirePassword = (value) =>
  requireString(value, "password", { max: 200, trim: false });

const toClientUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  company: user.company,
  avatar: user.avatar,
  createdAt: user.createdAt,
});

export const registerUser = asyncHandler(async (req, res) => {
  requirePlainObject(req.body);
  const name = requireString(req.body.name, "name", { max: 200 });
  const email = requireEmail(req.body.email);
  const password = requirePassword(req.body.password);
  const company = optionalString(req.body.company, "company", { max: 200 });

  if (!name || !password) {
    throw new ApiError(400, "Please add all fields");
  }

  const exists = await User.findOne({ email });
  if (exists) {
    throw new ApiError(409, "User already exists");
  }

  const user = await User.create({ name, email, password, company });

  res.status(201).json({
    success: true,
    token: generateToken(user._id),
    user: toClientUser(user),
  });
});

export const login = asyncHandler(async (req, res) => {
  requirePlainObject(req.body);
  const email = requireEmail(req.body.email);
  const password = requirePassword(req.body.password);

  if (!password) {
    throw new ApiError(400, "Please add all fields");
  }

  const user = await User.findOne({ email }).select(
    "+password",
  );
  // console.log("Found user:", user); //* DEBUG & TEST
  if (!user || !(await user.matchPassword(password))) {
    throw new ApiError(401, "Invalid credentials");
  }

  res.json({
    success: true,
    token: generateToken(user._id),
    user: toClientUser(user),
  });
});

export const getMe = asyncHandler(async (req, res) => {
  res.json({
    success: true,
    user: toClientUser(req.user),
  });
});

export const updateMe = asyncHandler(async (req, res) => {
  requirePlainObject(req.body);
  const user = req.user;

  if (req.body.name !== undefined)
    user.name = requireString(req.body.name, "name", { max: 200 });
  if (req.body.company !== undefined)
    user.company = requireString(req.body.company, "company", { max: 200 });
  if (req.body.avatar !== undefined)
    user.avatar = requireString(req.body.avatar, "avatar", { max: 2000 });
  if (req.body.password) user.password = requirePassword(req.body.password);

  await user.save();

  res.json({
    success: true,
    user: toClientUser(user),
  });
});
