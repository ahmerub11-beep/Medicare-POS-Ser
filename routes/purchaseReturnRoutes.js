const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/authMiddleware");
const {
  listPurchaseReturns,
  getPurchaseReturn,
  createPurchaseReturn,
} = require("../controllers/purchaseReturnController");

router.get("/", protect, listPurchaseReturns);
router.post("/", protect, createPurchaseReturn);
router.get("/:id", protect, getPurchaseReturn);

module.exports = router;
