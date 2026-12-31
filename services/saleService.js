const mongoose = require("mongoose");
const Product = require("../models/Product");
const Sale = require("../models/Sale");
const StockMovement = require("../models/StockMovement");
const Payment = require("../models/Payment");
const Batch = require("../models/Batch");
const Customer = require("../models/Customer");
const auditService = require("./auditService");

const populateCashier = { path: "cashier", select: "name email" };
const createError = (message, statusCode) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

exports.createSale = async ({ items, paymentMethod, cashier, discountPercent, discountAmount, customerId, prescription }) => {
  if (!Array.isArray(items) || items.length === 0) {
    throw createError("Add at least one product to the sale.", 400);
  }
  if (!["cash", "card", "mobile", "credit", "transfer"].includes(paymentMethod)) {
    throw createError("Select a valid payment method.", 400);
  }
  if (!mongoose.isValidObjectId(cashier)) {
    throw createError("Invalid cashier.", 400);
  }

  const quantities = new Map();
  for (const item of items) {
    if (!item || typeof item !== "object") {
      throw createError("The sale contains an invalid product or quantity.", 400);
    }
    const productId = String(item.productId || "");
    const quantity = Number(item.quantity);
    if (!mongoose.isValidObjectId(productId) || !Number.isInteger(quantity) || quantity < 1) {
      throw createError("The sale contains an invalid product or quantity.", 400);
    }
    const batchId = String(item.batchId || "no-batch");
    const lineKey = `${productId}:${batchId}`;
    quantities.set(lineKey, (quantities.get(lineKey) || 0) + quantity);
  }

  const session = await mongoose.startSession();
  try {
    let sale;
    await session.withTransaction(async () => {
      const saleItems = [];

      for (const [lineKey, quantity] of quantities) {
        const separatorIndex = lineKey.lastIndexOf(":");
        const productId = lineKey.slice(0, separatorIndex);
        const batchValue = lineKey.slice(separatorIndex + 1);
        const batchId = batchValue === "no-batch" ? null : batchValue;
        const matchingItem = items.find((item) =>
          String(item.productId) === productId &&
          String(item.batchId || "no-batch") === batchValue
        );
        const availableBatchCount = await Batch.countDocuments({
          product: productId,
          status: "active",
          quantity: { $gt: 0 },
          expiryDate: { $gt: new Date() },
        });
        if (availableBatchCount > 0 && !batchId) {
          throw createError("Select an available batch for this medicine.", 400);
        }
        if (batchId) {
          if (!mongoose.isValidObjectId(String(batchId))) {
            throw createError("The selected medicine batch is invalid.", 400);
          }
          const batch = await Batch.findOneAndUpdate(
            {
              _id: batchId,
              product: productId,
              status: "active",
              quantity: { $gte: quantity },
              expiryDate: { $gt: new Date() },
            },
            { $inc: { quantity: -quantity } },
            { new: true, session }
          );
          if (!batch) {
            throw createError("The selected batch is expired or has insufficient quantity.", 400);
          }
        }
        const product = await Product.findOneAndUpdate(
          { _id: productId, status: "active", stock: { $gte: quantity } },
          { $inc: { stock: -quantity } },
          { new: true, session }
        );
        if (!product) {
          throw createError(
            "A product is unavailable or has insufficient stock. Refresh the product list and try again.",
            400
          );
        }
        if (product.prescriptionRequired && !String(prescription || "").trim()) {
          throw createError(`Prescription is required for ${product.name}.`, 400);
        }

        const subtotal = product.price * quantity;
        saleItems.push({
          product: product._id,
          name: product.name,
          sku: product.sku || "",
          quantity,
          unitPrice: product.price,
          subtotal,
          batch: batchId && mongoose.isValidObjectId(String(batchId)) ? batchId : null,
        });
        await StockMovement.create(
          [{
            product: product._id,
            type: "sale",
            quantityChange: -quantity,
            previousStock: product.stock + quantity,
            newStock: product.stock,
            performedBy: cashier,
          }],
          { session }
        );
      }

      const subtotal = saleItems.reduce((sum, item) => sum + item.subtotal, 0);
      const percent = Math.max(0, Math.min(100, Number(discountPercent || 0)));
      const requestedAmount = Math.max(0, Number(discountAmount || 0));
      const lineDiscountAmount = items.reduce(
        (sum, item) => sum + Math.max(0, Number(item.discountAmount || item.discount || 0)),
        0
      );
      const percentAmount = subtotal * percent / 100;
      const discount = Math.min(subtotal, requestedAmount + lineDiscountAmount + percentAmount);
      const total = Math.max(0, subtotal - discount);

      if (paymentMethod === "credit") {
        if (!mongoose.isValidObjectId(String(customerId || ""))) {
          throw createError("Select a customer for a credit sale.", 400);
        }
        const customer = await Customer.findOne({
          _id: customerId,
          status: "active",
        }).session(session);
        if (!customer) throw createError("Selected customer is not available.", 400);
        const balance = (customer.ledger || []).reduce(
          (sum, entry) => sum + Number(entry.debit || 0) - Number(entry.credit || 0),
          0
        );
        if (Number(customer.creditLimit || 0) > 0 && balance + total > Number(customer.creditLimit)) {
          throw createError("This sale exceeds the customer's credit limit.", 400);
        }
      }

      [sale] = await Sale.create(
        [{
          invoiceNumber: `INV-${new Date().toISOString().replace(/[-:.TZ]/g, "").slice(0, 14)}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
          items: saleItems,
          total,
          paymentMethod,
          cashier,
          customer: mongoose.isValidObjectId(String(customerId || "")) ? customerId : null,
          discountPercent: percent,
          discountAmount: discount,
          prescription: typeof prescription === "string" ? prescription.trim() : "",
        }],
        { session }
      );
      await Payment.create(
        [{
          paymentNumber: `PAY-${new Date().toISOString().replace(/[-:.TZ]/g, "").slice(0, 14)}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
          type: "incoming",
          amount: total,
          method: paymentMethod,
          status: paymentMethod === "credit" ? "pending" : "completed",
          sale: sale._id,
          reference: sale.invoiceNumber,
          paidAt: new Date(),
          recordedBy: cashier,
        }],
        { session }
      );
      if (paymentMethod === "credit" && customerId) {
        await Customer.findByIdAndUpdate(
          customerId,
          {
            $push: {
              ledger: {
                type: "sale",
                reference: sale.invoiceNumber,
                description: "Credit POS sale",
                debit: total,
                credit: 0,
              },
            },
          },
          { session }
        );
      }
      await auditService.createAuditLog({
        actor: cashier,
        action: "create",
        entity: "Sale",
        entityId: sale._id,
        details: {
          invoiceNumber: sale.invoiceNumber,
          total,
          discountPercent: Number(discountPercent || 0),
          discountAmount: Number(discountAmount || 0),
        },
      }, session);
    });

    return Sale.findById(sale._id).populate(populateCashier).lean();
  } finally {
    await session.endSession();
  }
};

exports.listSales = async ({ cashier } = {}) =>
  Sale.find(cashier ? { cashier } : {})
    .populate(populateCashier)
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();

exports.getSale = async (id, { cashier } = {}) => {
  if (!mongoose.isValidObjectId(id)) throw createError("Invalid sale ID.", 400);
  const sale = await Sale.findOne(cashier ? { _id: id, cashier } : { _id: id }).populate(populateCashier).lean();
  if (!sale) throw createError("Sale not found.", 404);
  return sale;
};

exports.returnSale = async ({ id, actor }) => {
  if (!mongoose.isValidObjectId(id)) throw createError("Invalid sale ID.", 400);
  const session = await mongoose.startSession();
  try {
    let sale;
    await session.withTransaction(async () => {
      sale = await Sale.findOneAndUpdate(
        { _id: id, status: "completed" },
        { $set: { status: "returned" } },
        { new: true, session }
      );
      if (!sale) throw createError("Sale not found or it has already been returned.", 400);

      for (const item of sale.items) {
        const product = await Product.findByIdAndUpdate(
          item.product,
          { $inc: { stock: item.quantity } },
          { new: true, session }
        );
        if (!product) throw createError(`Could not restore stock for ${item.name}.`, 400);
        if (item.batch) {
          await Batch.findByIdAndUpdate(item.batch, { $inc: { quantity: item.quantity } }, { session });
        }
        await StockMovement.create(
          [{
            product: product._id,
            type: "sale_return",
            quantityChange: item.quantity,
            previousStock: product.stock - item.quantity,
            newStock: product.stock,
            reference: sale.invoiceNumber,
            performedBy: actor || null,
          }],
          { session }
        );
      }
      await Payment.updateMany(
        { sale: sale._id, status: { $ne: "void" } },
        { $set: { status: "refunded" } },
        { session }
      );
      await auditService.createAuditLog({
        actor,
        action: "return",
        entity: "Sale",
        entityId: sale._id,
        details: { invoiceNumber: sale.invoiceNumber, total: sale.total },
      }, session);
    });

    return Sale.findById(sale._id).populate(populateCashier).lean();
  } finally {
    await session.endSession();
  }
};
