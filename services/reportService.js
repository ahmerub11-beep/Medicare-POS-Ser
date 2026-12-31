const Customer = require("../models/Customer");
const Expense = require("../models/Expense");
const Product = require("../models/Product");
const Sale = require("../models/Sale");

exports.getSalesReport = async () =>
  Sale.find()
    .populate("cashier", "name email")
    .sort({ createdAt: -1 })
    .limit(500)
    .lean();

exports.getStockReport = async () =>
  Product.find({ status: "active" })
    .select("name sku barcode category price stock")
    .populate("category", "name")
    .sort({ name: 1 })
    .limit(500)
    .lean();

exports.getExpenseReport = async () =>
  Expense.find({ status: "active" })
    .populate("category", "name")
    .sort({ expenseDate: -1, createdAt: -1 })
    .limit(500)
    .lean();

exports.getCreditReport = async () =>
  Customer.find({ status: "active" })
    .select("name phone email ledger")
    .sort({ name: 1 })
    .limit(500)
    .lean();
