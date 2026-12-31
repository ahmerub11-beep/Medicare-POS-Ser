const notImplemented = (_req, res) =>
  res.status(501).json({ success: false, message: "Settings endpoints are not implemented yet." });

exports.getSettings = notImplemented;
exports.updateSettings = notImplemented;
