const express = require("express");
const router = express.Router();
const { protect, authorize, authorizeManagerPermission } = require("../middleware/authMiddleware");
const { getCurrentShift, startShift, endShift, listShifts, verifyShift } = require("../controllers/shiftController");

router.get("/current", protect, authorize("staff"), getCurrentShift);
router.post("/start", protect, authorize("staff"), startShift);
router.post("/end", protect, authorize("staff"), endShift);
router.get("/", protect, authorize("superadmin", "manager"), listShifts);
router.patch("/:id/verify", protect, authorize("superadmin", "manager"), authorizeManagerPermission("verifyShifts"), verifyShift);

module.exports = router;
