const reportService = require("../services/reportService");

exports.getSalesReport = async (_req, res) => {
  try {
    const sales = await reportService.getSalesReport();
    return res.status(200).json({ success: true, sales });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.getStockReport = async (_req, res) => {
  try {
    const products = await reportService.getStockReport();
    return res.status(200).json({ success: true, products });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.getExpenseReport = async (_req, res) => {
  try {
    const expenses = await reportService.getExpenseReport();
    return res.status(200).json({ success: true, expenses });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.getCreditReport = async (_req, res) => {
  try {
    const customers = await reportService.getCreditReport();
    return res.status(200).json({ success: true, customers });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
