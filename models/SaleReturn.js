const mongoose = require("mongoose");

const saleReturnItemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
    productName: { type: String, required: true, trim: true },
    quantity: { type: Number, required: true, min: 1, validate: Number.isInteger },
    unitPrice: { type: Number, required: true, min: 0 },
    lineTotal: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const saleReturnSchema = new mongoose.Schema(
  {
    returnNumber: { type: String, required: true, unique: true, trim: true },
    sale: { type: mongoose.Schema.Types.ObjectId, ref: "Sale", required: true },
    items: {
      type: [saleReturnItemSchema],
      required: true,
      validate: (items) => items.length > 0,
    },
    total: { type: Number, required: true, min: 0 },
    reason: { type: String, trim: true, default: "" },
    refundMethod: {
      type: String,
      enum: ["cash", "card", "transfer"],
      default: null,
    },
    status: { type: String, enum: ["pending", "approved", "rejected", "processed", "cancelled"], default: "pending" },
    processedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model("SaleReturn", saleReturnSchema);
