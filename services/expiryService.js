const mongoose = require("mongoose");
const Batch = require("../models/Batch");

exports.listExpiringBatches = async ({ withinDays = 30 } = {}) => {
  const days = Number(withinDays);
  if (!Number.isInteger(days) || days < 0 || days > 3650) {
    const error = new Error("Expiry window must be a whole number between 0 and 3650 days.");
    error.statusCode = 400;
    throw error;
  }

  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() + days);
  return Batch.find({
    status: "active",
    expiryDate: { $ne: null, $lte: cutoff },
  })
    .populate("product", "name sku")
    .populate("supplier", "name")
    .sort({ expiryDate: 1, batchNumber: 1 })
    .lean();
};

exports.getBatchExpiryStatus = (batch, now = new Date()) => {
  if (!batch || !batch.expiryDate || !mongoose.isValidObjectId(batch._id)) return "unknown";
  return new Date(batch.expiryDate) < now ? "expired" : "expiring";
};
