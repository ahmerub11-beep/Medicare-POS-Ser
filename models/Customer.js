const mongoose = require("mongoose");

const ledgerEntrySchema = new mongoose.Schema(
  {
    type: { type: String, enum: ["sale", "payment", "credit", "adjustment"], required: true },
    reference: { type: String, trim: true, default: "" },
    description: { type: String, trim: true, default: "" },
    debit: { type: Number, default: 0, min: 0 },
    credit: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);

const customerSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    nameKey: { type: String, required: true, unique: true, select: false },
    phone: { type: String, trim: true, default: "" },
    email: { type: String, trim: true, default: "" },
    address: { type: String, trim: true, default: "" },
    ledger: { type: [ledgerEntrySchema], default: [] },
    creditLimit: { type: Number, default: 0, min: 0 },
    status: { type: String, enum: ["active", "inactive"], default: "active" },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Customer", customerSchema);
