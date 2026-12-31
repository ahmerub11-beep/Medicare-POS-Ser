const express = require("express");
const router = express.Router();

const {
  login,
  register,
  getMe,
} = require("../controllers/authController");

const { protect, optionalProtect, authorize } = require("../middleware/authMiddleware");
const validate = require("../middleware/validateMiddleware");
const authValidator = require("../validators/authValidator");

// Public login
router.post("/login", validate(authValidator.validateLogin), login);

// Public users can create staff accounts; elevated roles are checked in the controller.
router.post("/register", optionalProtect, validate(authValidator.validateRegister), register);

// Current logged-in user
router.get("/me", protect, getMe);

module.exports = router;
