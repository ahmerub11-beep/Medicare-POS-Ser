const express = require("express");
const router = express.Router();

const { protect } = require("../middleware/authMiddleware");
const { listNotifications } = require("../controllers/notificationController");

router.get("/", protect, listNotifications);

module.exports = router;
