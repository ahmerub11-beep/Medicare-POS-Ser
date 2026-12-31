const mongoose = require("mongoose");
const Batch = require("../models/Batch");
const Product = require("../models/Product");
const Purchase = require("../models/Purchase");
const StockMovement = require("../models/StockMovement");
const Supplier = require("../models/Supplier");
const auditService = require("./auditService");

const createError = (message, statusCode) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};
const populatePurchase = [
  { path: "supplier", select: "name phone email" },
  { path: "createdBy", select: "name email" },
  { path: "items.product", select: "name sku" },
  { path: "items.batch", select: "batchNumber expiryDate" },
];
const validDate = (value) => {
  if (value === undefined || value === null || value === "") return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};
const generateReference = () =>
  `PUR-${new Date().toISOString().replace(/[-:.TZ]/g, "").slice(0, 14)}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;

exports.listPurchases = async () =>
  Purchase.find().populate(populatePurchase).sort({ purchaseDate: -1, createdAt: -1 }).limit(100).lean();

exports.getPurchase = async (id) => {
  if (!mongoose.isValidObjectId(id)) throw createError("Invalid purchase ID.", 400);
  const purchase = await Purchase.findById(id).populate(populatePurchase).lean();
  if (!purchase) throw createError("Purchase not found.", 404);
  return purchase;
};

exports.createPurchase = async ({ supplier: supplierId, purchaseDate, items, paymentStatus, createdBy }) => {
  if (!mongoose.isValidObjectId(supplierId)) throw createError("Select a valid supplier.", 400);
  const date = validDate(purchaseDate);
  if (!date) throw createError("Enter a valid purchase date.", 400);
  if (!Array.isArray(items) || items.length === 0) throw createError("Add at least one purchase item.", 400);
  if (paymentStatus !== undefined && !["Paid", "Partially paid", "Unpaid"].includes(paymentStatus)) {
    throw createError("Invalid payment status.", 400);
  }

  const session = await mongoose.startSession();
  try {
    let purchase;
    await session.withTransaction(async () => {
      const supplier = await Supplier.findOne({ _id: supplierId, status: "active" }).session(session);
      if (!supplier) throw createError("Supplier not found or inactive.", 404);

      const purchaseItems = [];
      for (const item of items) {
        if (!item || typeof item !== "object") {
          throw createError("A purchase item has an invalid product or quantity.", 400);
        }
        const productId = String(item.productId || item.product || "");
        const quantity = Number(item.quantity);
        const unitCost = Number(item.unitCost !== undefined ? item.unitCost : item.cost);
        if (!mongoose.isValidObjectId(productId) || !Number.isSafeInteger(quantity) || quantity < 1) {
          throw createError("A purchase item has an invalid product or quantity.", 400);
        }
        if (!Number.isFinite(unitCost) || unitCost < 0) {
          throw createError("A purchase item has an invalid unit cost.", 400);
        }

        const product = await Product.findOneAndUpdate(
          { _id: productId, status: "active" },
          { $inc: { stock: quantity } },
          { new: true, session }
        );
        if (!product) throw createError("A purchase item refers to an unavailable product.", 404);

        let batch = null;
        const batchNumber = typeof item.batchNumber === "string" ? item.batchNumber.trim() : "";
        if (batchNumber) {
          const expiryDate = item.expiryDate ? validDate(item.expiryDate) : null;
          const manufacturingDate = item.manufacturingDate ? validDate(item.manufacturingDate) : null;
          if (item.expiryDate && !expiryDate) throw createError("Enter a valid batch expiry date.", 400);
          if (item.manufacturingDate && !manufacturingDate) {
            throw createError("Enter a valid batch manufacturing date.", 400);
          }
          batch = await Batch.findOne({ product: product._id, batchNumber }).session(session);
          if (batch) {
            batch.quantity += quantity;
            batch.unitCost = unitCost;
            if (expiryDate) batch.expiryDate = expiryDate;
            if (manufacturingDate) batch.manufacturingDate = manufacturingDate;
            batch.supplier = supplier._id;
            await batch.save({ session });
          } else {
            [batch] = await Batch.create(
              [{
                product: product._id,
                supplier: supplier._id,
                batchNumber,
                expiryDate,
                manufacturingDate,
                quantity,
                unitCost,
              }],
              { session }
            );
          }
        }

        purchaseItems.push({
          product: product._id,
          batch: batch ? batch._id : null,
          productName: product.name,
          sku: product.sku || "",
          quantity,
          cost: unitCost,
          lineTotal: quantity * unitCost,
        });
        await StockMovement.create(
          [{
            product: product._id,
            batch: batch ? batch._id : null,
            type: "purchase",
            quantityChange: quantity,
            previousStock: product.stock - quantity,
            newStock: product.stock,
            performedBy: createdBy || null,
          }],
          { session }
        );
      }

      const total = purchaseItems.reduce((sum, item) => sum + item.lineTotal, 0);
      [purchase] = await Purchase.create(
        [{
          reference: generateReference(),
          supplier: supplier._id,
          supplierName: supplier.name,
          purchaseDate: date,
          paymentStatus: paymentStatus || "Unpaid",
          items: purchaseItems,
          total,
          createdBy: createdBy || null,
        }],
        { session }
      );
      await auditService.createAuditLog({
        actor: createdBy,
        action: "create",
        entity: "Purchase",
        entityId: purchase._id,
        details: { reference: purchase.reference, total },
      }, session);
    });

    return Purchase.findById(purchase._id).populate(populatePurchase).lean();
  } finally {
    await session.endSession();
  }
};

exports.updatePurchase = async (id, updates, actor) => {
  if (!mongoose.isValidObjectId(id)) throw createError("Invalid purchase ID.", 400);
  if (!updates || typeof updates !== "object") throw createError("Purchase updates are required.", 400);
  const allowedUpdates = {};
  if (updates.purchaseDate !== undefined) {
    const date = validDate(updates.purchaseDate);
    if (!date) throw createError("Enter a valid purchase date.", 400);
    allowedUpdates.purchaseDate = date;
  }
  if (updates.paymentStatus !== undefined) {
    if (!["Paid", "Partially paid", "Unpaid"].includes(updates.paymentStatus)) {
      throw createError("Invalid payment status.", 400);
    }
    allowedUpdates.paymentStatus = updates.paymentStatus;
  }
  if (Object.keys(allowedUpdates).length === 0) {
    throw createError("Provide a purchase date or payment status to update.", 400);
  }

  const session = await mongoose.startSession();
  try {
    let purchase;
    await session.withTransaction(async () => {
      purchase = await Purchase.findByIdAndUpdate(
        id,
        { $set: allowedUpdates },
        { new: true, runValidators: true, session }
      );
      if (!purchase) throw createError("Purchase not found.", 404);
      await auditService.createAuditLog({
        actor,
        action: "update",
        entity: "Purchase",
        entityId: purchase._id,
        details: allowedUpdates,
      }, session);
    });
    return Purchase.findById(purchase._id).populate(populatePurchase).lean();
  } finally {
    await session.endSession();
  }
};
