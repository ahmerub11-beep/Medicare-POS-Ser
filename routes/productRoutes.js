const express = require("express");
const router = express.Router();

const { protect, authorize } = require("../middleware/authMiddleware");
const validate = require("../middleware/validateMiddleware");
const productValidator = require("../validators/productValidator");
const {
  listProducts,
  getProduct,
  createProduct,
  updateProduct,
  deleteProduct,
} = require("../controllers/productController");

router.get("/", protect, listProducts);
router.post("/", protect, authorize("superadmin", "manager"), validate(productValidator.validateProduct), createProduct);
router.get("/:id", protect, getProduct);
router.put("/:id", protect, authorize("superadmin", "manager"), validate(productValidator.validateProduct), updateProduct);
router.delete("/:id", protect, authorize("superadmin", "manager"), deleteProduct);

module.exports = router;
