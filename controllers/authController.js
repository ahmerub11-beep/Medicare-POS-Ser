
const User = require("../models/User");
const bcrypt = require("bcrypt");
const mongoose = require("mongoose");
const authService = require("../services/authService");

// LOGIN
exports.login = async (req, res) => {
  try {
    const { token, user } = await authService.loginUser(req.body);
    res.status(200).json({
      success: true,
      message: "Login successful",
      token,
      user,
    });
  } catch (error) {
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message,
    });
  }
};

// REGISTER USER
exports.register = async (req, res) => {
  try {
    if (req.body.role === "manager" && req.user?.role !== "superadmin") {
      return res.status(403).json({
        success: false,
        message: "Only a superadmin can create manager accounts",
      });
    }
    const user = await authService.registerUser(req.body);
    res.status(201).json({
      success: true,
      message: "User registered successfully",
      user,
    });
  } catch (error) {
    res.status(error.statusCode || (error.code === 11000 ? 409 : 500)).json({
      success: false,
      message: error.message,
    });
  }
};

// GET LOGGED IN USER
exports.getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select("-password");

    res.status(200).json({
      success: true,
      user,
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

exports.listUsers = async (req, res) => {
  try {
    const search = String(req.query.search || "").trim();
    const filter = {};
    if (req.user.role === "manager") {
      filter.role = "staff";
    }
    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regex = new RegExp(escaped, "i");
      filter.$or = [{ name: regex }, { email: regex }, { role: regex }];
    }
    const users = await User.find(filter).select("-password").sort({ name: 1 }).lean();
    return res.status(200).json({ success: true, users });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.getUser = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ success: false, message: "Invalid user ID" });
  }
  try {
    const user = await User.findById(req.params.id).select("-password").lean();
    if (!user) return res.status(404).json({ success: false, message: "User not found" });
    if (req.user.role === "manager" && user.role !== "staff") {
      return res.status(403).json({ success: false, message: "Managers can only view staff accounts" });
    }
    return res.status(200).json({ success: true, user });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateUser = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ success: false, message: "Invalid user ID" });
  }
  try {
    const existing = await User.findById(req.params.id).select("+password");
    if (!existing) return res.status(404).json({ success: false, message: "User not found" });

    const name = typeof req.body.name === "string" ? req.body.name.trim() : existing.name;
    const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : existing.email;
    const role = req.body.role !== undefined ? req.body.role : existing.role;
    const status = req.body.status !== undefined ? req.body.status : existing.status;
    const discountLimit = req.body.discountLimit !== undefined ? Number(req.body.discountLimit) : existing.discountLimit;
    const managerPermissions = req.body.managerPermissions && typeof req.body.managerPermissions === "object"
      ? { ...existing.managerPermissions?.toObject?.(), ...req.body.managerPermissions }
      : existing.managerPermissions;

    if (!name) return res.status(400).json({ success: false, message: "Name is required" });
    if (!email) return res.status(400).json({ success: false, message: "Email is required" });
    if (!["superadmin", "manager", "staff"].includes(role)) {
      return res.status(400).json({ success: false, message: "Invalid role" });
    }
    if (!["active", "inactive"].includes(status)) {
      return res.status(400).json({ success: false, message: "Invalid status" });
    }
    if (!Number.isFinite(discountLimit) || discountLimit < 0 || discountLimit > 100) {
      return res.status(400).json({ success: false, message: "Discount limit must be between 0 and 100 percent" });
    }
    if (req.user.role === "manager" && role !== "staff") {
      return res.status(403).json({ success: false, message: "Managers can only assign the staff role" });
    }
    if (req.user.role === "manager" && existing.role !== "staff") {
      return res.status(403).json({ success: false, message: "Managers can only manage staff accounts" });
    }
    if (role === "superadmin" && req.user.role !== "superadmin") {
      return res.status(403).json({ success: false, message: "Only a superadmin can assign the superadmin role" });
    }
    if (role === "manager" && req.user.role !== "superadmin") {
      return res.status(403).json({ success: false, message: "Only a superadmin can assign the manager role" });
    }
    if (existing.role === "superadmin" && req.user.role !== "superadmin") {
      return res.status(403).json({ success: false, message: "Only a superadmin can modify another superadmin" });
    }

    existing.name = name;
    existing.email = email;
    existing.role = role;
    existing.status = status;
    existing.discountLimit = role === "staff" ? discountLimit : 0;
    if (role === "manager" && req.user.role === "superadmin") {
      existing.managerPermissions = managerPermissions;
    }

    if (typeof req.body.password === "string" && req.body.password) {
      if (req.body.password.length < 6) {
        return res.status(400).json({ success: false, message: "Password must be at least 6 characters" });
      }
      existing.password = await bcrypt.hash(req.body.password, 12);
    }

    await existing.save();
    const user = await User.findById(existing._id).select("-password").lean();
    return res.status(200).json({ success: true, user });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ success: false, message: "Email already registered" });
    }
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.deleteUser = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ success: false, message: "Invalid user ID" });
  }
  try {
    const existing = await User.findById(req.params.id);
    if (!existing) return res.status(404).json({ success: false, message: "User not found" });
    if (existing._id.toString() === req.user.id) {
      return res.status(400).json({ success: false, message: "You cannot deactivate your own account" });
    }
    if (existing.role === "superadmin") {
      return res.status(403).json({ success: false, message: "Superadmin accounts cannot be deactivated" });
    }
    if (req.user.role === "manager" && existing.role !== "staff") {
      return res.status(403).json({ success: false, message: "Managers can only deactivate staff accounts" });
    }
    existing.status = "inactive";
    await existing.save();
    return res.status(200).json({ success: true, message: "User deactivated" });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
