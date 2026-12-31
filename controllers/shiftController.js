const mongoose = require("mongoose");
const Shift = require("../models/Shift");
const Sale = require("../models/Sale");
const Payment = require("../models/Payment");
const { authorize } = require("../middleware/authMiddleware");
const auditService = require("../services/auditService");

const normalizeRole = (req) => String(req.user?.role || "").trim().toLowerCase();

const parseDate = (value) => {
  if (!value) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value));
  if (!match) return null;
  const [, year, month, day] = match.map(Number);
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  return date;
};

const getShiftTotals = async (shift, asOf) => {
  const periodEnd = shift.endedAt || asOf || new Date();
  const saleFilter = {
    cashier: shift.staff,
    createdAt: { $gte: shift.startedAt, $lte: periodEnd },
  };

  const sales = await Sale.find(saleFilter)
    .select("total paymentMethod status")
    .lean();

  const cashSales = sales
    .filter((sale) => sale.status === "completed" && sale.paymentMethod === "cash")
    .reduce((sum, sale) => sum + Number(sale.total || 0), 0);
  const cardOnlineSales = sales
    .filter((sale) => sale.status === "completed" && ["card", "mobile", "transfer"].includes(sale.paymentMethod))
    .reduce((sum, sale) => sum + Number(sale.total || 0), 0);
  const creditSales = sales
    .filter((sale) => sale.status === "completed" && sale.paymentMethod === "credit")
    .reduce((sum, sale) => sum + Number(sale.total || 0), 0);

  const cashRefunds = await Payment.aggregate([
    {
      $match: {
        recordedBy: new mongoose.Types.ObjectId(String(shift.staff)),
        type: "incoming",
        status: "refunded",
        method: "cash",
        updatedAt: { $gte: shift.startedAt, $lte: periodEnd },
      },
    },
    { $group: { _id: null, total: { $sum: "$amount" } } },
  ]);

  const refundTotal = cashRefunds[0]?.total || 0;
  const expectedCash = Number(shift.openingCash || 0) + cashSales - refundTotal;
  return { cashSales, cardOnlineSales, creditSales, cashRefunds: refundTotal, expectedCash };
};

exports.getCurrentShift = async (req, res) => {
  try {
    const selectedDate = parseDate(req.query.date);
    if (req.query.date && !selectedDate) {
      return res.status(400).json({ success: false, message: "Invalid shift date" });
    }

    let shift;
    let asOf;
    if (selectedDate) {
      const selectedDayStart = new Date(selectedDate);
      selectedDayStart.setHours(0, 0, 0, 0);
      const selectedDayEnd = new Date(selectedDate);
      selectedDayEnd.setHours(23, 59, 59, 999);
      asOf = selectedDayEnd;
      shift = await Shift.findOne({
        staff: req.user.id,
        $or: [
          { status: "open", startedAt: { $lte: selectedDayEnd } },
          {
            status: "closed",
            startedAt: { $lte: selectedDayEnd },
            endedAt: { $gte: selectedDayStart },
          },
        ],
      }).sort({ startedAt: -1 }).lean();
    } else {
      shift = await Shift.findOne({ staff: req.user.id, status: "open" })
        .sort({ startedAt: -1 })
        .lean();
    }

    if (!shift) return res.status(200).json({ success: true, shift: null, totals: null });
    const totals = await getShiftTotals(shift, asOf);
    return res.status(200).json({ success: true, shift, totals });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.startShift = async (req, res) => {
  try {
    const openingCash = Number(req.body.openingCash);
    if (!Number.isFinite(openingCash) || openingCash < 0) {
      return res.status(400).json({ success: false, message: "Opening cash must be zero or greater." });
    }
    const existing = await Shift.findOne({ staff: req.user.id, status: "open" });
    if (existing) return res.status(409).json({ success: false, message: "You already have an active shift." });

    const shift = await Shift.create({
      staff: req.user.id,
      openingCash,
      startedAt: new Date(),
    });
    return res.status(201).json({ success: true, shift, totals: await getShiftTotals(shift) });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.endShift = async (req, res) => {
  try {
    const closingCash = Number(req.body.closingCash);
    if (!Number.isFinite(closingCash) || closingCash < 0) {
      return res.status(400).json({ success: false, message: "Closing cash must be zero or greater." });
    }
    const shift = await Shift.findOne({ staff: req.user.id, status: "open" }).sort({ startedAt: -1 });
    if (!shift) return res.status(404).json({ success: false, message: "No active shift found." });

    const endedAt = new Date();
    shift.endedAt = endedAt;
    const totals = await getShiftTotals({ ...shift.toObject(), endedAt });
    shift.cashSales = totals.cashSales;
    shift.cardOnlineSales = totals.cardOnlineSales;
    shift.creditSales = totals.creditSales;
    shift.cashRefunds = totals.cashRefunds;
    shift.expectedCash = totals.expectedCash;
    shift.closingCash = closingCash;
    shift.cashDifference = closingCash - totals.expectedCash;
    shift.status = "closed";
    await shift.save();

    return res.status(200).json({
      success: true,
      shift,
      totals: { ...totals, closingCash, cashDifference: shift.cashDifference },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.listShifts = async (req, res) => {
  try {
    if (!["superadmin", "manager"].includes(normalizeRole(req))) {
      return res.status(403).json({ success: false, message: "You do not have permission." });
    }
    const filter = {};
    if (req.query.staff) filter.staff = req.query.staff;
    if (req.query.status) filter.status = req.query.status;
    const shifts = await Shift.find(filter)
      .populate("staff", "name email")
      .sort({ startedAt: -1 })
      .limit(100)
      .lean();
    return res.status(200).json({ success: true, shifts });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.verifyShift = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid shift ID." });
    }
    const status = String(req.body.status || "");
    if (!["verified", "rejected"].includes(status)) {
      return res.status(400).json({ success: false, message: "Verification status must be verified or rejected." });
    }
    const shift = await Shift.findById(req.params.id);
    if (!shift) return res.status(404).json({ success: false, message: "Shift not found." });
    shift.verificationStatus = status;
    shift.verifiedBy = req.user.id;
    shift.verifiedAt = new Date();
    shift.verificationNote = typeof req.body.note === "string" ? req.body.note.trim() : "";
    await shift.save();
    await auditService.createAuditLog({
      actor: req.user.id,
      action: `shift_${status}`,
      entity: "Shift",
      entityId: shift._id,
      details: { staff: shift.staff, status, cashDifference: shift.cashDifference },
    });
    return res.status(200).json({ success: true, shift });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
