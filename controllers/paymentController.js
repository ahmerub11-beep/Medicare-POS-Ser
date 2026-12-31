const paymentService = require("../services/paymentService");

exports.listPayments = async (_req, res) => {
  try {
    const payments = await paymentService.listPayments();
    return res.status(200).json({ success: true, payments });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.getPayment = async (req, res) => {
  try {
    const payment = await paymentService.getPayment(req.params.id);
    return res.status(200).json({ success: true, payment });
  } catch (error) {
    return res.status(error.statusCode || 500).json({ success: false, message: error.message });
  }
};

exports.createPayment = async (req, res) => {
  try {
    const payment = await paymentService.createPayment(req.body, req.user?.id);
    return res.status(201).json({ success: true, payment });
  } catch (error) {
    return res.status(error.statusCode || 500).json({ success: false, message: error.message });
  }
};
