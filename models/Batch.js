const mongoose = require("mongoose");

const batchSchema = new mongoose.Schema(
  {
    batchNumber: { type: String, required: true, trim: true },
    product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
    supplier: { type: mongoose.Schema.Types.ObjectId, ref: "Supplier", default: null },
    manufacturingDate: { type: Date, default: null },
    expiryDate: { type: Date, default: null },
    quantity: { type: Number, required: true, min: 0, default: 0 },
    unitCost: { type: Number, required: true, min: 0, default: 0 },
    status: {
      type: String,
      enum: ["active", "recalled", "inactive"],
      default: "active",
    },
  },
  { timestamps: true }
);

batchSchema.index({ product: 1, batchNumber: 1 }, { unique: true });
batchSchema.index({ expiryDate: 1 });

module.exports = mongoose.model("Batch", batchSchema);
