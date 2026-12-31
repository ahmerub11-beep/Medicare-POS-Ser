const express = require("express");
const router = express.Router();

const { protect, authorize, authorizeManagerPermission } = require("../middleware/authMiddleware");
const { returnSale, createReturnRequest, listReturnRequests, approveReturnRequest, rejectReturnRequest } = require("../controllers/saleReturnController");

router.post("/:id/return", protect, authorize("superadmin", "manager"), returnSale);
router.post("/:id/return-request", protect, authorize("staff", "superadmin", "manager"), createReturnRequest);
router.get("/requests", protect, authorize("superadmin", "manager"), listReturnRequests);
router.post("/requests/:id/approve", protect, authorize("superadmin", "manager"), authorizeManagerPermission("approveReturns"), approveReturnRequest);
router.post("/requests/:id/reject", protect, authorize("superadmin", "manager"), authorizeManagerPermission("approveReturns"), rejectReturnRequest);

module.exports = router;
