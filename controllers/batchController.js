const mongoose = require("mongoose");
const Batch = require("../models/Batch");

const payload = (body = {}) => ({
  batchNumber: typeof body.batchNumber === "string" ? body.batchNumber.trim() : "",
  product: body.product || body.productId,
  supplier: body.supplier || body.supplierId || null,
  manufacturingDate: body.manufacturingDate ? new Date(body.manufacturingDate) : null,
  expiryDate: body.expiryDate ? new Date(body.expiryDate) : null,
  quantity: Number(body.quantity || 0),
  unitCost: Number(body.unitCost || 0),
});

exports.listBatches = async (req, res) => {
  try {
    const filter = { status: "active" };
    if (req.query.productId) filter.product = req.query.productId;
    if (req.query.available === "true") {
      filter.quantity = { $gt: 0 };
      filter.expiryDate = { $gt: new Date() };
    }
    const batches = await Batch.find(filter)
      .populate("product", "name sku barcode")
      .populate("supplier", "name")
      .sort({ expiryDate: 1 })
      .lean();
    return res.status(200).json({ success: true, batches });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.getBatch = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid batch ID" });
  const batch = await Batch.findById(req.params.id).populate("product", "name").lean();
  if (!batch) return res.status(404).json({ success: false, message: "Batch not found" });
  return res.status(200).json({ success: true, batch });
};

exports.createBatch = async (req, res) => {
  const data = payload(req.body);
  if (!data.batchNumber) return res.status(400).json({ success: false, message: "Batch number is required" });
  if (!mongoose.isValidObjectId(String(data.product || ""))) return res.status(400).json({ success: false, message: "Valid product is required" });
  if (!Number.isFinite(data.quantity) || data.quantity < 0 || !Number.isFinite(data.unitCost) || data.unitCost < 0) {
    return res.status(400).json({ success: false, message: "Invalid quantity or unit cost" });
  }
  try {
    const batch = await Batch.create(data);
    return res.status(201).json({ success: true, batch });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateBatch = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid batch ID" });
  const data = payload(req.body);
  const batch = await Batch.findByIdAndUpdate(req.params.id, { $set: data }, { new: true, runValidators: true }).lean();
  if (!batch) return res.status(404).json({ success: false, message: "Batch not found" });
  return res.status(200).json({ success: true, batch });
};

exports.deleteBatch = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid batch ID" });
  const batch = await Batch.findByIdAndUpdate(req.params.id, { $set: { status: "inactive" } }, { new: true }).lean();
  if (!batch) return res.status(404).json({ success: false, message: "Batch not found" });
  return res.status(200).json({ success: true, message: "Batch removed" });
};
