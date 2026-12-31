const mongoose = require("mongoose");
const Customer = require("../models/Customer");
const auditService = require("../services/auditService");

const payload = (body = {}) => {
  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!name) return { error: "Customer name is required" };
  if (name.length > 120) return { error: "Customer name must be 120 characters or fewer" };
  return {
    customer: {
      name,
      nameKey: name.toLowerCase(),
      phone: typeof body.phone === "string" ? body.phone.trim() : "",
      email: typeof body.email === "string" ? body.email.trim() : "",
      address: typeof body.address === "string" ? body.address.trim() : "",
      creditLimit: body.creditLimit === undefined ? 0 : Number(body.creditLimit),
    },
  };
};

exports.listCustomers = async (req, res) => {
  try {
    const search = String(req.query.search || "").trim();
    const filter = { status: "active" };
    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regex = new RegExp(escaped, "i");
      filter.$or = [{ name: regex }, { phone: regex }, { email: regex }];
    }
    const customers = await Customer.find(filter)
      .select("name phone email address ledger status createdAt")
      .sort({ name: 1 })
      .lean();
    return res.status(200).json({ success: true, customers });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.getCustomer = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ success: false, message: "Invalid customer ID" });
  }
  try {
    const customer = await Customer.findOne({ _id: req.params.id, status: "active" }).lean();
    if (!customer) return res.status(404).json({ success: false, message: "Customer not found" });
    return res.status(200).json({ success: true, customer });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.createCustomer = async (req, res) => {
  const { customer, error } = payload(req.body);
  if (error) return res.status(400).json({ success: false, message: error });
  try {
    const created = await Customer.create(customer);
    return res.status(201).json({ success: true, customer: created });
  } catch (createError) {
    if (createError.code === 11000) {
      return res.status(409).json({ success: false, message: "A customer with this name already exists" });
    }
    return res.status(500).json({ success: false, message: createError.message });
  }
};

exports.addLedgerEntry = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ success: false, message: "Invalid customer ID" });
  }
  const type = String(req.body?.type || "");
  if (!["sale", "payment", "credit", "adjustment"].includes(type)) {
    return res.status(400).json({ success: false, message: "Invalid ledger entry type" });
  }
  const debit = Number(req.body?.debit || 0);
  const credit = Number(req.body?.credit || 0);
  if (!Number.isFinite(debit) || !Number.isFinite(credit) || debit < 0 || credit < 0 || (debit === 0 && credit === 0)) {
    return res.status(400).json({ success: false, message: "Enter a non-negative debit or credit amount" });
  }
  try {
    const customer = await Customer.findOneAndUpdate(
      { _id: req.params.id, status: "active" },
      {
        $push: {
          ledger: {
            type,
            reference: typeof req.body.reference === "string" ? req.body.reference.trim() : "",
            description: typeof req.body.description === "string" ? req.body.description.trim() : "",
            debit,
            credit,
          },
        },
      },
      { new: true, runValidators: true }
    ).lean();
    if (!customer) return res.status(404).json({ success: false, message: "Customer not found" });
    return res.status(200).json({ success: true, customer });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateCreditLimit = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ success: false, message: "Invalid customer ID" });
  }
  const creditLimit = Number(req.body?.creditLimit);
  if (!Number.isFinite(creditLimit) || creditLimit < 0) {
    return res.status(400).json({ success: false, message: "Credit limit must be zero or greater" });
  }
  try {
    const customer = await Customer.findOneAndUpdate(
      { _id: req.params.id, status: "active" },
      { $set: { creditLimit } },
      { new: true, runValidators: true }
    ).lean();
    if (!customer) return res.status(404).json({ success: false, message: "Customer not found" });
    await auditService.createAuditLog({
      actor: req.user.id,
      action: "update_credit_limit",
      entity: "Customer",
      entityId: customer._id,
      details: { creditLimit },
    });
    return res.status(200).json({ success: true, customer });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
