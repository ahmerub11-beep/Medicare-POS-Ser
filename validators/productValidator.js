const mongoose = require("mongoose");

exports.validateProduct = (body) => {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return "Product details are required.";
  }

  const errors = [];
  if (typeof body.name !== "string" || !body.name.trim()) {
    errors.push("Product name is required.");
  }

  const price = Number(body.price);
  if (
    body.price === undefined ||
    body.price === null ||
    body.price === "" ||
    !Number.isFinite(price) ||
    price < 0
  ) {
    errors.push("Price must be a non-negative number.");
  }

  if (body.stock !== undefined) {
    const stock = Number(body.stock);
    if (body.stock === null || body.stock === "" || !Number.isInteger(stock) || stock < 0) {
      errors.push("Stock must be a non-negative whole number.");
    }
  }

  for (const field of ["sku", "barcode"]) {
    if (body[field] !== undefined && typeof body[field] !== "string") {
      errors.push(`${field === "sku" ? "SKU" : "Barcode"} must be text.`);
    }
  }

  if (Object.prototype.hasOwnProperty.call(body, "categoryId")) {
    const categoryId = body.categoryId;
    if (
      categoryId !== null &&
      categoryId !== "" &&
      (typeof categoryId !== "string" || !mongoose.isValidObjectId(categoryId))
    ) {
      errors.push("Invalid product category.");
    }
  }
  return errors;
};
