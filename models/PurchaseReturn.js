const mongoose = require("mongoose");

const purchaseReturnItemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
    batch: { type: mongoose.Schema.Types.ObjectId, ref: "Batch", default: null },
    productName: { type: String, required: true, trim: true },
    quantity: { type: Number, required: true, min: 1, validate: Number.isInteger },
    unitCost: { type: Number, required: true, min: 0 },
    lineTotal: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const purchaseReturnSchema = new mongoose.Schema(
  {
    purchase: { type: mongoose.Schema.Types.ObjectId, ref: "Purchase", required: true },
    supplier: { type: mongoose.Schema.Types.ObjectId, ref: "Supplier", required: true },
    returnDate: { type: Date, required: true, default: Date.now },
    reason: { type: String, trim: true, default: "" },
    items: {
      type: [purchaseReturnItemSchema],
      required: true,
      validate: (items) => items.length > 0,
    },
    total: { type: Number, required: true, min: 0 },
    status: { type: String, enum: ["processed", "cancelled"], default: "processed" },
    processedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model("PurchaseReturn", purchaseReturnSchema);
