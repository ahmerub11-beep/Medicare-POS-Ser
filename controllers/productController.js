const Product = require("../models/Product");
const Category = require("../models/Category");
const mongoose = require("mongoose");

const getProductPayload = (body = {}) => {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "Product details are required" };
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const price = Number(body.price);
  const stock = body.stock === undefined ? 0 : Number(body.stock);
  const categoryId = body.categoryId == null ? "" : body.categoryId;
  const hasCategory = Object.prototype.hasOwnProperty.call(body, "categoryId");

  if (!name) return { error: "Product name is required" };
  if (
    body.price === undefined ||
    body.price === null ||
    body.price === "" ||
    !Number.isFinite(price) ||
    price < 0
  ) {
    return { error: "Price must be a non-negative number" };
  }
  if (
    body.stock === null ||
    body.stock === "" ||
    !Number.isInteger(stock) ||
    stock < 0
  ) {
    return { error: "Stock must be a non-negative whole number" };
  }
  if (typeof categoryId !== "string") {
    return { error: "Invalid product category" };
  }
  if (categoryId && !mongoose.isValidObjectId(categoryId)) {
    return { error: "Invalid product category" };
  }

  return {
    product: {
      name,
      sku: typeof body.sku === "string" ? body.sku.trim() : "",
      barcode: typeof body.barcode === "string" ? body.barcode.trim() : "",
      genericName: typeof body.genericName === "string" ? body.genericName.trim() : "",
      brand: typeof body.brand === "string" ? body.brand.trim() : "",
      prescriptionRequired: body.prescriptionRequired === true,
      price,
      stock,
      ...(hasCategory ? { category: null } : {}),
    },
    categoryId,
  };
};

const assignProductCategory = async (product, categoryId) => {
  if (!categoryId) return null;

  const category = await Category.findOne({
    _id: categoryId,
    status: "active",
  }).select("_id");

  if (!category) return "Selected category is not available";

  product.category = category._id;
  return null;
};

exports.listProducts = async (req, res) => {
  try {
    const search = String(req.query.search || "").trim();
    const filter = { status: "active" };

    if (search) {
      const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const searchRegex = new RegExp(escapedSearch, "i");
      filter.$or = [
        { name: searchRegex },
        { sku: searchRegex },
        { barcode: searchRegex },
        { genericName: searchRegex },
        { brand: searchRegex },
      ];
    }

    const products = await Product.find(filter)
      .select("name sku barcode genericName brand prescriptionRequired category price stock")
      .populate("category", "name")
      .sort({ name: 1 })
      .limit(50)
      .lean();

    res.status(200).json({ success: true, products });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getProduct = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ success: false, message: "Invalid product ID" });
  }

  try {
    const product = await Product.findOne({
      _id: req.params.id,
      status: "active",
    })
      .select("name sku barcode genericName brand prescriptionRequired category price stock status")
      .populate("category", "name")
      .lean();

    if (!product) {
      return res.status(404).json({ success: false, message: "Product not found" });
    }

    return res.status(200).json({ success: true, product });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.createProduct = async (req, res) => {
  try {
    const { product, categoryId, error } = getProductPayload(req.body);
    if (error) {
      return res.status(400).json({ success: false, message: error });
    }

    const categoryError = await assignProductCategory(product, categoryId);
    if (categoryError) {
      return res.status(400).json({ success: false, message: categoryError });
    }

    const createdProduct = await Product.create(product);
    const populatedProduct = await Product.findById(createdProduct._id)
      .populate("category", "name")
      .lean();
    return res.status(201).json({ success: true, product: populatedProduct });
  } catch (createError) {
    return res.status(500).json({ success: false, message: createError.message });
  }
};

exports.updateProduct = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ success: false, message: "Invalid product ID" });
  }

  try {
    const { product, categoryId, error } = getProductPayload(req.body);
    if (error) {
      return res.status(400).json({ success: false, message: error });
    }

    const categoryError = await assignProductCategory(product, categoryId);
    if (categoryError) {
      return res.status(400).json({ success: false, message: categoryError });
    }

    const updatedProduct = await Product.findOneAndUpdate(
      { _id: req.params.id, status: "active" },
      { $set: product },
      { new: true, runValidators: true }
    )
      .populate("category", "name")
      .lean();

    if (!updatedProduct) {
      return res.status(404).json({ success: false, message: "Product not found" });
    }

    return res.status(200).json({ success: true, product: updatedProduct });
  } catch (updateError) {
    return res.status(500).json({ success: false, message: updateError.message });
  }
};

exports.deleteProduct = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ success: false, message: "Invalid product ID" });
  }

  try {
    const deletedProduct = await Product.findOneAndUpdate(
      { _id: req.params.id, status: "active" },
      { $set: { status: "inactive" } },
      { new: true }
    ).lean();

    if (!deletedProduct) {
      return res.status(404).json({ success: false, message: "Product not found" });
    }

    return res.status(200).json({ success: true, message: "Product deleted" });
  } catch (deleteError) {
    return res.status(500).json({ success: false, message: deleteError.message });
  }
};
