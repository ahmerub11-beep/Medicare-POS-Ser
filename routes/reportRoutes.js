const express = require("express");
const router = express.Router();
const { protect, authorize } = require("../middleware/authMiddleware");
const {
  getSalesReport,
  getStockReport,
  getExpenseReport,
  getCreditReport,
} = require("../controllers/reportController");

router.get("/sales", protect, authorize("superadmin", "manager"), getSalesReport);
router.get("/stock", protect, authorize("superadmin", "manager"), getStockReport);
router.get("/expenses", protect, authorize("superadmin", "manager"), getExpenseReport);
router.get("/credit", protect, authorize("superadmin", "manager"), getCreditReport);

module.exports = router;
