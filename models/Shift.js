const mongoose = require("mongoose");

const shiftSchema = new mongoose.Schema(
  {
    staff: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    status: { type: String, enum: ["open", "closed"], default: "open" },
    openingCash: { type: Number, required: true, min: 0, default: 0 },
    closingCash: { type: Number, min: 0, default: null },
    startedAt: { type: Date, required: true, default: Date.now },
    endedAt: { type: Date, default: null },
    cashSales: { type: Number, min: 0, default: 0 },
    cardOnlineSales: { type: Number, min: 0, default: 0 },
    creditSales: { type: Number, min: 0, default: 0 },
    cashRefunds: { type: Number, min: 0, default: 0 },
    expectedCash: { type: Number, min: 0, default: 0 },
    cashDifference: { type: Number, default: 0 },
    verificationStatus: { type: String, enum: ["pending", "verified", "rejected"], default: "pending" },
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    verifiedAt: { type: Date, default: null },
    verificationNote: { type: String, trim: true, default: "" },
  },
  { timestamps: true }
);

shiftSchema.index({ staff: 1, status: 1, startedAt: -1 });

module.exports = mongoose.model("Shift", shiftSchema);
