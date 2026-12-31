const express = require("express");
const router = express.Router();

const { protect, authorize } = require("../middleware/authMiddleware");
const { getDashboardSummary } = require("../controllers/dashboardController");

router.get("/summary", protect, authorize("superadmin", "manager", "staff"), getDashboardSummary);

module.exports = router;
