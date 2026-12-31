const express = require("express");
const router = express.Router();
const { protect, authorize, authorizeManagerPermission } = require("../middleware/authMiddleware");
const { listCustomers, getCustomer, createCustomer, addLedgerEntry, updateCreditLimit } = require("../controllers/customerController");
const validate = require("../middleware/validateMiddleware");
const customerValidator = require("../validators/customerValidator");

router.get("/", protect, listCustomers);
router.post("/", protect, validate(customerValidator.validateCreateCustomer), createCustomer);
router.get("/:id", protect, getCustomer);
router.post("/:id/ledger", protect, authorize("superadmin", "manager"), validate(customerValidator.validateLedgerEntry), addLedgerEntry);
router.patch("/:id/credit-limit", protect, authorize("superadmin", "manager"), authorizeManagerPermission("manageCustomerCredit"), updateCreditLimit);

module.exports = router;
