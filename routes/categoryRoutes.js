const express = require("express");
const router = express.Router();

const { protect, authorize } = require("../middleware/authMiddleware");
const { listCategories, createCategory } = require("../controllers/categoryController");

router.get("/", protect, listCategories);
router.post("/", protect, authorize("superadmin", "manager"), createCategory);

module.exports = router;
