
const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },

    password: {
      type: String,
      required: true,
      minlength: 6,
      select: false,
    },

    role: {
      type: String,
      enum: ["superadmin", "manager", "staff"],
      default: "staff",
      required: true,
    },

    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active",
    },
    discountLimit: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },
    managerPermissions: {
      staffDiscount: { type: Boolean, default: true },
      monitorSales: { type: Boolean, default: true },
      approveReturns: { type: Boolean, default: true },
      approveStockAdjustments: { type: Boolean, default: true },
      verifyShifts: { type: Boolean, default: true },
      managePurchases: { type: Boolean, default: true },
      manageCustomerCredit: { type: Boolean, default: true },
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("User", userSchema);
