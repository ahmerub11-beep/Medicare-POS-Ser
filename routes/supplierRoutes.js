const express = require("express");
const router = express.Router();

const { protect, authorize } = require("../middleware/authMiddleware");
const {
  listSuppliers,
  getSupplier,
  createSupplier,
  updateSupplier,
  deleteSupplier,
} = require("../controllers/supplierController");

router.get("/", protect, listSuppliers);
router.post("/", protect, authorize("superadmin", "manager"), createSupplier);
router.get("/:id", protect, authorize("superadmin", "manager"), getSupplier);
router.put("/:id", protect, authorize("superadmin", "manager"), updateSupplier);
router.delete("/:id", protect, authorize("superadmin", "manager"), deleteSupplier);

module.exports = router;
