const mongoose = require("mongoose");

const pharmacySettingSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, default: "default" },
    pharmacy: {
      name: { type: String, trim: true, default: "" },
      phone: { type: String, trim: true, default: "" },
      email: { type: String, trim: true, default: "" },
      address: { type: String, trim: true, default: "" },
      currency: { type: String, trim: true, default: "USD" },
    },
    receipt: {
      heading: { type: String, trim: true, default: "" },
      footer: { type: String, trim: true, default: "Thank you for your purchase." },
      showContact: { type: Boolean, default: true },
      showTax: { type: Boolean, default: true },
    },
    tax: {
      enabled: { type: Boolean, default: false },
      name: { type: String, trim: true, default: "Sales tax" },
      rate: { type: Number, min: 0, max: 100, default: 0 },
      taxId: { type: String, trim: true, default: "" },
    },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model("PharmacySetting", pharmacySettingSchema);
