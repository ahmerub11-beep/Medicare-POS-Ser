const express = require("express");
const router = express.Router();

const { protect, authorize, authorizeManagerPermission } = require("../middleware/authMiddleware");
const {
  listInventory,
  listLowStock,
  adjustStock,
} = require("../controllers/inventoryController");

router.get("/", protect, listInventory);
router.get("/low-stock", protect, listLowStock);
router.patch("/:id/stock", protect, authorize("superadmin", "manager"), authorizeManagerPermission("approveStockAdjustments"), adjustStock);

module.exports = router;
