const inventoryService = require("../services/inventoryService");

exports.listInventory = async (req, res) => {
  try {
    const inventory = await inventoryService.listInventory(req.query.search);
    return res.status(200).json({ success: true, inventory });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.listLowStock = async (req, res) => {
  const threshold = req.query.threshold === undefined ? 10 : Number(req.query.threshold);
  if (!Number.isInteger(threshold) || threshold < 0) {
    return res.status(400).json({ success: false, message: "Stock threshold must be a non-negative whole number." });
  }

  try {
    const result = await inventoryService.listLowStock(threshold);
    return res.status(200).json({ success: true, ...result });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.adjustStock = async (req, res) => {
  try {
    const product = await inventoryService.adjustStock({
      productId: req.params.id,
      adjustment: req.body?.adjustment,
      actor: req.user?.id,
      reason: req.body?.reason,
    });
    return res.status(200).json({ success: true, product });
  } catch (error) {
    return res.status(error.statusCode || 500).json({ success: false, message: error.message });
  }
};
