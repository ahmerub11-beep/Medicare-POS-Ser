const express = require("express");
const router = express.Router();
const { protect, authorize } = require("../middleware/authMiddleware");
const {
  listBatches,
  getBatch,
  createBatch,
  updateBatch,
  deleteBatch,
} = require("../controllers/batchController");

router.get("/", protect, listBatches);
router.post("/", protect, authorize("superadmin", "manager"), createBatch);
router.get("/:id", protect, getBatch);
router.put("/:id", protect, authorize("superadmin", "manager"), updateBatch);
router.delete("/:id", protect, authorize("superadmin", "manager"), deleteBatch);

module.exports = router;
