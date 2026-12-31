const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/authMiddleware");
const {
  listPayments,
  getPayment,
  createPayment,
} = require("../controllers/paymentController");

router.get("/", protect, listPayments);
router.post("/", protect, createPayment);
router.get("/:id", protect, getPayment);

module.exports = router;
