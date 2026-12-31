const express = require("express");
const router = express.Router();
const { protect, authorize } = require("../middleware/authMiddleware");
const {
  listCategories,
  createCategory,
  listExpenses,
  createExpense,
  deleteExpense,
} = require("../controllers/expenseController");

router.get("/categories", protect, listCategories);
router.post("/categories", protect, authorize("superadmin", "manager"), createCategory);
router.get("/", protect, authorize("superadmin", "manager"), listExpenses);
router.post("/", protect, authorize("superadmin", "manager"), createExpense);
router.delete("/:id", protect, authorize("superadmin", "manager"), deleteExpense);

module.exports = router;
