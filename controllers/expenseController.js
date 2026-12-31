const mongoose = require("mongoose");
const Expense = require("../models/Expense");
const ExpenseCategory = require("../models/ExpenseCategory");

exports.listCategories = async (req, res) => {
  try {
    const categories = await ExpenseCategory.find({ status: "active" }).sort({ name: 1 }).lean();
    return res.status(200).json({ success: true, categories });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.createCategory = async (req, res) => {
  const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  const description = typeof req.body?.description === "string" ? req.body.description.trim() : "";
  if (!name) return res.status(400).json({ success: false, message: "Expense category name is required" });
  if (name.length > 80) return res.status(400).json({ success: false, message: "Category name must be 80 characters or fewer" });
  try {
    const category = await ExpenseCategory.create({ name, nameKey: name.toLowerCase(), description });
    return res.status(201).json({ success: true, category });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ success: false, message: "An expense category with this name already exists" });
    }
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.listExpenses = async (req, res) => {
  try {
    const filter = { status: "active" };
    if (req.query.categoryId) {
      if (!mongoose.isValidObjectId(String(req.query.categoryId))) {
        return res.status(400).json({ success: false, message: "Invalid expense category" });
      }
      filter.category = req.query.categoryId;
    }
    const expenses = await Expense.find(filter)
      .populate("category", "name")
      .sort({ expenseDate: -1, createdAt: -1 })
      .lean();
    return res.status(200).json({ success: true, expenses });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.createExpense = async (req, res) => {
  const title = typeof req.body?.title === "string" ? req.body.title.trim() : "";
  const categoryId = typeof req.body?.categoryId === "string" ? req.body.categoryId.trim() : "";
  const amount = Number(req.body?.amount);
  const expenseDate = req.body?.expenseDate ? new Date(req.body.expenseDate) : null;

  if (!title) return res.status(400).json({ success: false, message: "Expense title is required" });
  if (!mongoose.isValidObjectId(categoryId)) return res.status(400).json({ success: false, message: "Select a valid expense category" });
  if (!Number.isFinite(amount) || amount < 0) return res.status(400).json({ success: false, message: "Amount must be a non-negative number" });
  if (!expenseDate || Number.isNaN(expenseDate.getTime())) return res.status(400).json({ success: false, message: "A valid expense date is required" });

  const paymentMethods = ["cash", "card", "transfer", "cheque", "other"];
  const paymentMethod = paymentMethods.includes(req.body?.paymentMethod) ? req.body.paymentMethod : "cash";

  try {
    const category = await ExpenseCategory.findOne({ _id: categoryId, status: "active" }).select("_id");
    if (!category) return res.status(400).json({ success: false, message: "Selected expense category is not available" });

    const expense = await Expense.create({
      title,
      category: category._id,
      amount,
      expenseDate,
      paymentMethod,
      reference: typeof req.body.reference === "string" ? req.body.reference.trim() : "",
      notes: typeof req.body.notes === "string" ? req.body.notes.trim() : "",
    });
    const populated = await Expense.findById(expense._id).populate("category", "name").lean();
    return res.status(201).json({ success: true, expense: populated });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.deleteExpense = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ success: false, message: "Invalid expense ID" });
  }
  try {
    const expense = await Expense.findOneAndUpdate(
      { _id: req.params.id, status: "active" },
      { $set: { status: "inactive" } },
      { new: true }
    ).lean();
    if (!expense) return res.status(404).json({ success: false, message: "Expense not found" });
    return res.status(200).json({ success: true, message: "Expense deleted" });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
