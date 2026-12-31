const salesController = require("./salesController");
const Sale = require("../models/Sale");
const SaleReturn = require("../models/SaleReturn");
const auditService = require("../services/auditService");
const saleService = require("../services/saleService");

exports.returnSale = salesController.returnSale;

exports.createReturnRequest = async (req, res) => {
  try {
    const sale = await Sale.findOne({
      _id: req.params.id,
      ...(req.user.role === "staff" ? { cashier: req.user.id } : {}),
    }).lean();
    if (!sale) return res.status(404).json({ success: false, message: "Sale not found." });
    if (sale.status !== "completed") {
      return res.status(400).json({ success: false, message: "This sale cannot be returned." });
    }

    const existing = await SaleReturn.findOne({ sale: sale._id, status: "pending" }).lean();
    if (existing) return res.status(409).json({ success: false, message: "A pending return request already exists." });

    const returnRequest = await SaleReturn.create({
      returnNumber: `SR-${new Date().toISOString().replace(/[-:.TZ]/g, "").slice(0, 14)}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
      sale: sale._id,
      items: sale.items.map((item) => ({
        product: item.product,
        productName: item.name,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        lineTotal: item.subtotal,
      })),
      total: sale.total,
      reason: typeof req.body.reason === "string" ? req.body.reason.trim() : "",
      refundMethod: ["cash", "card", "transfer"].includes(req.body.refundMethod) ? req.body.refundMethod : null,
      status: "pending",
      requestedBy: req.user.id,
    });

    return res.status(201).json({ success: true, returnRequest });
  } catch (error) {
    return res.status(error.statusCode || 500).json({ success: false, message: error.message });
  }
};

exports.listReturnRequests = async (req, res) => {
  try {
    const status = req.query.status || "pending";
    const requests = await SaleReturn.find({ status })
      .populate("sale", "invoiceNumber total")
      .populate("requestedBy", "name email")
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    return res.status(200).json({ success: true, requests });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.approveReturnRequest = async (req, res) => {
  try {
    const returnRequest = await SaleReturn.findById(req.params.id);
    if (!returnRequest) return res.status(404).json({ success: false, message: "Return request not found." });
    if (returnRequest.status !== "pending") return res.status(409).json({ success: false, message: "Return request is already processed." });

    await saleService.returnSale({
      id: returnRequest.sale.toString(),
      actor: req.user.id,
    });

    returnRequest.status = "approved";
    returnRequest.processedBy = req.user.id;
    await returnRequest.save();
    await auditService.createAuditLog({
      actor: req.user.id,
      action: "approve_sale_return",
      entity: "SaleReturn",
      entityId: returnRequest._id,
      details: { sale: returnRequest.sale, returnNumber: returnRequest.returnNumber },
    });
    return res.status(200).json({ success: true, request: returnRequest });
  } catch (error) {
    return res.status(error.statusCode || 500).json({ success: false, message: error.message });
  }
};

exports.rejectReturnRequest = async (req, res) => {
  try {
    const returnRequest = await SaleReturn.findById(req.params.id);
    if (!returnRequest) return res.status(404).json({ success: false, message: "Return request not found." });
    if (returnRequest.status !== "pending") return res.status(409).json({ success: false, message: "Return request is already processed." });
    returnRequest.status = "rejected";
    returnRequest.processedBy = req.user.id;
    await returnRequest.save();
    await auditService.createAuditLog({
      actor: req.user.id,
      action: "reject_sale_return",
      entity: "SaleReturn",
      entityId: returnRequest._id,
      details: { sale: returnRequest.sale, returnNumber: returnRequest.returnNumber },
    });
    return res.status(200).json({ success: true, request: returnRequest });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
