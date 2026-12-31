const notImplemented = (_req, res) =>
  res.status(501).json({ success: false, message: "Purchase returns are not implemented yet." });

exports.listPurchaseReturns = notImplemented;
exports.getPurchaseReturn = notImplemented;
exports.createPurchaseReturn = notImplemented;
