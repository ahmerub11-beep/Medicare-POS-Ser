const express = require("express");
const router = express.Router();
const { protect, authorize, authorizeManagerPermission } = require("../middleware/authMiddleware");
const validate = require("../middleware/validateMiddleware");
const purchaseValidator = require("../validators/purchaseValidator");
const {
  listPurchases,
  getPurchase,
  createPurchase,
  updatePurchase,
} = require("../controllers/purchaseController");

router.get("/", protect, authorize("superadmin", "manager"), listPurchases);
router.post("/", protect, authorize("superadmin", "manager"), authorizeManagerPermission("managePurchases"), validate(purchaseValidator.validateCreatePurchase), createPurchase);
router.get("/:id", protect, authorize("superadmin", "manager"), getPurchase);
router.put("/:id", protect, authorize("superadmin", "manager"), authorizeManagerPermission("managePurchases"), validate(purchaseValidator.validateUpdatePurchase), updatePurchase);

module.exports = router;
