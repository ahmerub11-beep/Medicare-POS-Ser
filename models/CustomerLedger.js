const mongoose = require("mongoose");

const customerLedgerSchema = new mongoose.Schema(
  {
    customer: { type: mongoose.Schema.Types.ObjectId, ref: "Customer", required: true },
    type: {
      type: String,
      enum: ["sale", "payment", "credit", "adjustment"],
      required: true,
    },
    reference: { type: String, trim: true, default: "" },
    description: { type: String, trim: true, default: "" },
    debit: { type: Number, min: 0, default: 0 },
    credit: { type: Number, min: 0, default: 0 },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);

customerLedgerSchema.index({ customer: 1, createdAt: -1 });

module.exports = mongoose.model("CustomerLedger", customerLedgerSchema);
