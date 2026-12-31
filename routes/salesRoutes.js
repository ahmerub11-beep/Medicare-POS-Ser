const express = require("express");
const router = express.Router();

const { protect, authorize } = require("../middleware/authMiddleware");
const validate = require("../middleware/validateMiddleware");
const saleValidator = require("../validators/saleValidator");
const {
  createSale,
  getSale,
  listSales,
  returnSale,
} = require("../controllers/salesController");

router.get("/", protect, authorize("superadmin", "manager", "staff"), listSales);
router.post("/", protect, authorize("superadmin", "manager", "staff"), validate(saleValidator.validateCreateSale), createSale);
router.get("/:id", protect, authorize("superadmin", "manager", "staff"), getSale);
router.post("/:id/return", protect, authorize("superadmin", "manager"), returnSale);

module.exports = router;
