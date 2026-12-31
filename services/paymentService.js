const mongoose = require("mongoose");
const Customer = require("../models/Customer");
const Payment = require("../models/Payment");
const Purchase = require("../models/Purchase");
const Sale = require("../models/Sale");
const auditService = require("./auditService");

const createError = (message, statusCode) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};
const populatePayment = [
  { path: "sale", select: "invoiceNumber total status" },
  { path: "purchase", select: "reference total paymentStatus" },
  { path: "customer", select: "name phone" },
  { path: "recordedBy", select: "name email" },
];
const generatePaymentNumber = () =>
  `PAY-${new Date().toISOString().replace(/[-:.TZ]/g, "").slice(0, 14)}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;

exports.listPayments = async () =>
  Payment.find().populate(populatePayment).sort({ paidAt: -1, createdAt: -1 }).limit(100).lean();

exports.getPayment = async (id) => {
  if (!mongoose.isValidObjectId(id)) throw createError("Invalid payment ID.", 400);
  const payment = await Payment.findById(id).populate(populatePayment).lean();
  if (!payment) throw createError("Payment not found.", 404);
  return payment;
};

exports.createPayment = async (input, actor) => {
  if (!input || typeof input !== "object") throw createError("Payment details are required.", 400);
  const type = input.type;
  const amount = Number(input.amount);
  const method = input.method;
  const status = input.status || "completed";
  if (!["incoming", "outgoing"].includes(type)) throw createError("Select a valid payment type.", 400);
  if (!Number.isFinite(amount) || amount <= 0) throw createError("Payment amount must be greater than zero.", 400);
  if (!["cash", "card", "mobile", "credit", "transfer", "cheque", "other"].includes(method)) {
    throw createError("Select a valid payment method.", 400);
  }
  if (!["pending", "completed", "refunded", "void"].includes(status)) {
    throw createError("Select a valid payment status.", 400);
  }
  const paidAt = input.paidAt ? new Date(input.paidAt) : new Date();
  if (Number.isNaN(paidAt.getTime())) throw createError("Enter a valid payment date.", 400);
  for (const key of ["sale", "purchase", "customer"]) {
    if (input[key] && !mongoose.isValidObjectId(input[key])) {
      throw createError(`Invalid ${key} ID.`, 400);
    }
  }
  if (type === "incoming" && input.purchase) throw createError("Incoming payments cannot be linked to a purchase.", 400);
  if (type === "outgoing" && (input.sale || input.customer)) {
    throw createError("Outgoing payments cannot be linked to a sale or customer.", 400);
  }

  const session = await mongoose.startSession();
  try {
    let payment;
    await session.withTransaction(async () => {
      if (input.sale && !(await Sale.exists({ _id: input.sale }).session(session))) {
        throw createError("Sale not found.", 404);
      }
      if (input.purchase && !(await Purchase.exists({ _id: input.purchase }).session(session))) {
        throw createError("Purchase not found.", 404);
      }
      let customer;
      if (input.customer) {
        customer = await Customer.findOne({ _id: input.customer, status: "active" }).session(session);
        if (!customer) throw createError("Customer not found or inactive.", 404);
      }

      [payment] = await Payment.create(
        [{
          paymentNumber: generatePaymentNumber(),
          type,
          amount,
          method,
          sale: input.sale || null,
          purchase: input.purchase || null,
          customer: input.customer || null,
          reference: input.reference || "",
          notes: input.notes || "",
          status,
          paidAt,
          recordedBy: actor || null,
        }],
        { session }
      );

      if (customer && type === "incoming" && payment.status === "completed") {
        customer.ledger.push({
          type: "payment",
          reference: payment.paymentNumber,
          description: "Customer payment",
          credit: amount,
        });
        await customer.save({ session });
      }

      if (input.purchase && payment.status === "completed") {
        const completedPayments = await Payment.find({
          purchase: input.purchase,
          type: "outgoing",
          status: "completed",
        }).session(session);
        const paidAmount = completedPayments.reduce((sum, item) => sum + item.amount, 0);
        const purchase = await Purchase.findById(input.purchase).session(session);
        purchase.paymentStatus = paidAmount >= purchase.total
          ? "Paid"
          : paidAmount > 0
            ? "Partially paid"
            : "Unpaid";
        await purchase.save({ session });
      }

      await auditService.createAuditLog({
        actor,
        action: "create",
        entity: "Payment",
        entityId: payment._id,
        details: { paymentNumber: payment.paymentNumber, type, amount },
      }, session);
    });
    return Payment.findById(payment._id).populate(populatePayment).lean();
  } finally {
    await session.endSession();
  }
};
