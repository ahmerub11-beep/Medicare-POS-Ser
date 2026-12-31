const purchaseService = require("../services/purchaseService");

exports.listPurchases = async (_req, res) => {
  try {
    const purchases = await purchaseService.listPurchases();
    return res.status(200).json({ success: true, purchases });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.getPurchase = async (req, res) => {
  try {
    const purchase = await purchaseService.getPurchase(req.params.id);
    return res.status(200).json({ success: true, purchase });
  } catch (error) {
    return res.status(error.statusCode || 500).json({ success: false, message: error.message });
  }
};

exports.createPurchase = async (req, res) => {
  try {
    const purchase = await purchaseService.createPurchase({
      ...req.body,
      createdBy: req.user?.id,
    });
    return res.status(201).json({ success: true, purchase });
  } catch (error) {
    return res.status(error.statusCode || 500).json({ success: false, message: error.message });
  }
};

exports.updatePurchase = async (req, res) => {
  try {
    const purchase = await purchaseService.updatePurchase(req.params.id, req.body, req.user?.id);
    return res.status(200).json({ success: true, purchase });
  } catch (error) {
    return res.status(error.statusCode || 500).json({ success: false, message: error.message });
  }
};
