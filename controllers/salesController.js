const saleService = require("../services/saleService");
const User = require("../models/User");
const auditService = require("../services/auditService");

exports.createSale = async (req, res) => {
  try {
    const discountKeys = ["discount", "discountAmount", "discountPercent", "discountPercentage"];
    const hasDiscount = discountKeys.some((key) => req.body?.[key] !== undefined && Number(req.body[key]) !== 0);
    if (req.user.role === "staff" && hasDiscount) {
      const staff = await User.findById(req.user.id).select("discountLimit").lean();
      const discountPercent = Number(
        req.body.discountPercent ?? req.body.discountPercentage ?? req.body.discount ?? 0
      );
      const discountAmount = Number(req.body.discountAmount || 0);
      if (discountPercent > Number(staff?.discountLimit || 0) || discountAmount > 0) {
        await auditService.createAuditLog({
          actor: req.user.id,
          action: "discount_blocked",
          entity: "Sale",
          details: { discountPercent, discountAmount, limit: Number(staff?.discountLimit || 0) },
        });
        return res.status(403).json({
          success: false,
          message: `Discount exceeds your ${Number(staff?.discountLimit || 0)}% limit.`,
        });
      }
    }
    const sale = await saleService.createSale({ ...req.body, cashier: req.user.id });
    return res.status(201).json({ success: true, sale });
  } catch (error) {
    return res.status(error.statusCode || 500).json({ success: false, message: error.message });
  }
};

exports.listSales = async (req, res) => {
  try {
    const sales = await saleService.listSales({
      cashier: req.user.role === "staff" ? req.user.id : null,
    });
    res.status(200).json({ success: true, sales });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getSale = async (req, res) => {
  try {
    const sale = await saleService.getSale(req.params.id, {
      cashier: req.user.role === "staff" ? req.user.id : null,
    });
    return res.status(200).json({ success: true, sale });
  } catch (error) {
    return res.status(error.statusCode || 500).json({ success: false, message: error.message });
  }
};

exports.returnSale = async (req, res) => {
  try {
    const sale = await saleService.returnSale({ id: req.params.id, actor: req.user?.id });
    return res.status(200).json({ success: true, sale });
  } catch (error) {
    return res.status(error.statusCode || 500).json({ success: false, message: error.message });
  }
};
