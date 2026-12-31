const mongoose = require("mongoose");
const Supplier = require("../models/Supplier");

const getSupplierPayload = (body = {}) => {
  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!name) return { error: "Supplier name is required" };
  if (name.length > 120) return { error: "Supplier name must be 120 characters or fewer" };

  return {
    supplier: {
      name,
      nameKey: name.toLowerCase(),
      contactPerson: typeof body.contactPerson === "string" ? body.contactPerson.trim() : "",
      email: typeof body.email === "string" ? body.email.trim() : "",
      phone: typeof body.phone === "string" ? body.phone.trim() : "",
      address: typeof body.address === "string" ? body.address.trim() : "",
    },
  };
};

exports.listSuppliers = async (req, res) => {
  try {
    const search = String(req.query.search || "").trim();
    const filter = { status: "active" };
    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regex = new RegExp(escaped, "i");
      filter.$or = [{ name: regex }, { contactPerson: regex }, { email: regex }, { phone: regex }];
    }
    const suppliers = await Supplier.find(filter).sort({ name: 1 }).lean();
    return res.status(200).json({ success: true, suppliers });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.getSupplier = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ success: false, message: "Invalid supplier ID" });
  }
  try {
    const supplier = await Supplier.findOne({ _id: req.params.id, status: "active" }).lean();
    if (!supplier) return res.status(404).json({ success: false, message: "Supplier not found" });
    return res.status(200).json({ success: true, supplier });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.createSupplier = async (req, res) => {
  const { supplier, error } = getSupplierPayload(req.body);
  if (error) return res.status(400).json({ success: false, message: error });
  try {
    const created = await Supplier.create(supplier);
    return res.status(201).json({ success: true, supplier: created });
  } catch (createError) {
    if (createError.code === 11000) {
      return res.status(409).json({ success: false, message: "A supplier with this name already exists" });
    }
    return res.status(500).json({ success: false, message: createError.message });
  }
};

exports.updateSupplier = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ success: false, message: "Invalid supplier ID" });
  }
  const { supplier, error } = getSupplierPayload(req.body);
  if (error) return res.status(400).json({ success: false, message: error });
  try {
    const updated = await Supplier.findOneAndUpdate(
      { _id: req.params.id, status: "active" },
      { $set: supplier },
      { new: true, runValidators: true }
    ).lean();
    if (!updated) return res.status(404).json({ success: false, message: "Supplier not found" });
    return res.status(200).json({ success: true, supplier: updated });
  } catch (updateError) {
    if (updateError.code === 11000) {
      return res.status(409).json({ success: false, message: "A supplier with this name already exists" });
    }
    return res.status(500).json({ success: false, message: updateError.message });
  }
};

exports.deleteSupplier = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ success: false, message: "Invalid supplier ID" });
  }
  try {
    const deleted = await Supplier.findOneAndUpdate(
      { _id: req.params.id, status: "active" },
      { $set: { status: "inactive" } },
      { new: true }
    ).lean();
    if (!deleted) return res.status(404).json({ success: false, message: "Supplier not found" });
    return res.status(200).json({ success: true, message: "Supplier deleted" });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
