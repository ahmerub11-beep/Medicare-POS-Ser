const express = require("express");
const router = express.Router();

const { protect, authorize } = require("../middleware/authMiddleware");
const validate = require("../middleware/validateMiddleware");
const saleValidator = require("../validators/saleValidator");
const { createSale, getSale, listSales } = require("../controllers/saleController");

router.get("/", protect, authorize("superadmin", "manager", "staff"), listSales);
router.post("/", protect, authorize("superadmin", "manager", "staff"), validate(saleValidator.validateCreateSale), createSale);
router.get("/:id", protect, authorize("superadmin", "manager", "staff"), getSale);
router.delete("/:id", protect, authorize("superadmin", "manager"), (req, res) => {
  res.status(405).json({
    success: false,
    message: "Invoice deletion is not allowed.",
  });
});

module.exports = router;
