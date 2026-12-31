const mongoose = require("mongoose");

const purchaseItemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
    batch: { type: mongoose.Schema.Types.ObjectId, ref: "Batch", default: null },
    productName: { type: String, required: true, trim: true },
    sku: { type: String, trim: true, default: "" },
    quantity: { type: Number, required: true, min: 1, validate: Number.isInteger },
    cost: { type: Number, required: true, min: 0 },
    lineTotal: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const purchaseSchema = new mongoose.Schema(
  {
    reference: { type: String, required: true, trim: true, unique: true },
    supplier: { type: mongoose.Schema.Types.ObjectId, ref: "Supplier", required: true },
    supplierName: { type: String, required: true, trim: true },
    purchaseDate: { type: Date, required: true },
    paymentStatus: {
      type: String,
      enum: ["Paid", "Partially paid", "Unpaid"],
      default: "Unpaid",
    },
    status: {
      type: String,
      enum: ["Received", "Returned", "Partially returned"],
      default: "Received",
    },
    items: {
      type: [purchaseItemSchema],
      required: true,
      validate: (items) => items.length > 0,
    },
    total: { type: Number, required: true, min: 0 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Purchase", purchaseSchema);
