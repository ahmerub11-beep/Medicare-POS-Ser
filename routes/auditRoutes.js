const express = require("express");
const router = express.Router();
const { protect, authorize } = require("../middleware/authMiddleware");
const auditService = require("../services/auditService");

router.get("/", protect, authorize("superadmin", "manager"), async (req, res) => {
  try {
    const logs = await auditService.listAuditLogs({
      actor: req.query.actor,
      entity: req.query.entity,
      entityId: req.query.entityId,
      limit: req.query.limit,
    });
    return res.status(200).json({ success: true, logs });
  } catch (error) {
    return res.status(error.statusCode || 500).json({ success: false, message: error.message });
  }
});

module.exports = router;
