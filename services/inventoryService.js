const mongoose = require("mongoose");
const Product = require("../models/Product");
const StockMovement = require("../models/StockMovement");
const auditService = require("./auditService");

const createError = (message, statusCode) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

exports.listInventory = async (searchValue = "") => {
  const search = String(searchValue).trim();
  const filter = { status: "active" };
  if (search) {
    const regex = new RegExp(escapeRegex(search), "i");
    filter.$or = [{ name: regex }, { sku: regex }, { barcode: regex }];
  }

  return Product.find(filter)
    .select("name sku barcode category price stock status updatedAt")
    .populate("category", "name")
    .sort({ name: 1 })
    .lean();
};

exports.listLowStock = async (threshold = 10) => {
  const normalizedThreshold = Number(threshold);
  if (!Number.isInteger(normalizedThreshold) || normalizedThreshold < 0) {
    throw createError("Stock threshold must be a non-negative whole number.", 400);
  }

  const products = await Product.find({
    status: "active",
    stock: { $lte: normalizedThreshold },
  })
    .select("name sku barcode category price stock updatedAt")
    .populate("category", "name")
    .sort({ stock: 1, name: 1 })
    .lean();

  return { products, threshold: normalizedThreshold };
};

exports.adjustStock = async ({ productId, adjustment, actor, reason }) => {
  if (!mongoose.isValidObjectId(productId)) {
    throw createError("Invalid product ID.", 400);
  }
  const amount = Number(adjustment);
  if (!Number.isSafeInteger(amount) || amount === 0) {
    throw createError("Stock adjustment must be a non-zero whole number.", 400);
  }

  const session = await mongoose.startSession();
  try {
    let updatedProduct;
    await session.withTransaction(async () => {
      const filter = { _id: productId, status: "active" };
      if (amount < 0) filter.stock = { $gte: Math.abs(amount) };
      updatedProduct = await Product.findOneAndUpdate(
        filter,
        { $inc: { stock: amount } },
        { new: true, runValidators: true, session }
      );

      if (!updatedProduct) {
        const exists = await Product.exists({ _id: productId, status: "active" }).session(session);
        if (exists) {
          throw createError("Adjustment cannot reduce stock below zero.", 400);
        }
        throw createError("Product not found.", 404);
      }

      const previousStock = updatedProduct.stock - amount;
      await StockMovement.create(
        [{
          product: updatedProduct._id,
          type: "adjustment",
          quantityChange: amount,
          previousStock,
          newStock: updatedProduct.stock,
          reason: typeof reason === "string" && reason.trim() ? reason.trim() : "Manual stock adjustment",
          performedBy: actor || null,
        }],
        { session }
      );
      await auditService.createAuditLog({
        actor,
        action: "adjust_stock",
        entity: "Product",
        entityId: updatedProduct._id,
        details: { adjustment: amount, previousStock, newStock: updatedProduct.stock, reason: typeof reason === "string" ? reason.trim() : "" },
      }, session);
    });

    return Product.findById(updatedProduct._id).populate("category", "name").lean();
  } finally {
    await session.endSession();
  }
};
