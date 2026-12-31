const express = require("express");
const router = express.Router();

const {
  listUsers,
  getUser,
  updateUser,
  deleteUser,
} = require("../controllers/userController");
const { protect, authorize } = require("../middleware/authMiddleware");
const validate = require("../middleware/validateMiddleware");
const userValidator = require("../validators/userValidator");

router.get("/", protect, authorize("superadmin", "manager"), listUsers);
router.get("/:id", protect, authorize("superadmin", "manager"), getUser);
router.put("/:id", protect, authorize("superadmin", "manager"), validate(userValidator.validateUpdateUser), updateUser);
router.delete("/:id", protect, authorize("superadmin", "manager"), deleteUser);

module.exports = router;
