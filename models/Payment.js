const mongoose = require("mongoose");

const paymentSchema = new mongoose.Schema(
  {
    paymentNumber: { type: String, trim: true, default: "" },
    type: { type: String, enum: ["incoming", "outgoing"], required: true },
    amount: { type: Number, required: true, min: 0 },
    method: {
      type: String,
      enum: ["cash", "card", "mobile", "credit", "transfer", "cheque", "other"],
      required: true,
    },
    status: {
      type: String,
      enum: ["pending", "completed", "refunded", "void"],
      default: "completed",
    },
    sale: { type: mongoose.Schema.Types.ObjectId, ref: "Sale", default: null },
    purchase: { type: mongoose.Schema.Types.ObjectId, ref: "Purchase", default: null },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: "Customer", default: null },
    reference: { type: String, trim: true, default: "" },
    notes: { type: String, trim: true, default: "" },
    paidAt: { type: Date, default: Date.now },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);

paymentSchema.index(
  { paymentNumber: 1 },
  { unique: true, partialFilterExpression: { paymentNumber: { $type: "string", $gt: "" } } }
);
paymentSchema.index({ sale: 1, createdAt: -1 });
paymentSchema.index({ customer: 1, createdAt: -1 });

module.exports = mongoose.model("Payment", paymentSchema);
