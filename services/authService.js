const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const User = require("../models/User");

const createError = (message, statusCode) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const toPublicUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
});

const generateToken = (user) =>
  jwt.sign(
    { id: user._id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: "1d" }
  );

exports.loginUser = async (input = {}) => {
  const { email, password } = input || {};
  if (typeof email !== "string" || !email.trim() || typeof password !== "string" || !password) {
    throw createError("Email and password are required", 400);
  }

  const user = await User.findOne({ email: email.toLowerCase().trim() }).select("+password");
  if (!user) {
    throw createError("Invalid email or password", 401);
  }
  if (user.status !== "active") {
    throw createError("Your account is inactive", 403);
  }
  if (!(await bcrypt.compare(password, user.password))) {
    throw createError("Invalid email or password", 401);
  }

  return { token: generateToken(user), user: toPublicUser(user) };
};

exports.registerUser = async (input = {}) => {
  const { name, email, password, role } = input || {};
  if (
    typeof name !== "string" || !name.trim()
    || typeof email !== "string" || !email.trim()
    || typeof password !== "string" || !password
    || !role
  ) {
    throw createError("All fields are required", 400);
  }
  if (password.length < 6) {
    throw createError("Password must be at least 6 characters", 400);
  }
  if (!["manager", "staff"].includes(role)) {
    throw createError("Invalid role", 400);
  }

  const normalizedEmail = email.toLowerCase().trim();
  if (await User.exists({ email: normalizedEmail })) {
    throw createError("Email already registered", 409);
  }

  try {
    const user = await User.create({
      name,
      email: normalizedEmail,
      password: await bcrypt.hash(password, 12),
      role,
    });
    return toPublicUser(user);
  } catch (error) {
    if (error.code === 11000) {
      throw createError("Email already registered", 409);
    }
    throw error;
  }
};
