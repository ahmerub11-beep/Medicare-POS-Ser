const express = require("express");
const router = express.Router();
const { protect, authorize } = require("../middleware/authMiddleware");
const { getSettings, updateSettings } = require("../controllers/settingController");

router.get("/", protect, getSettings);
router.put("/", protect, authorize("superadmin"), updateSettings);

module.exports = router;
