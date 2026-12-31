const mongoose = require("mongoose");

const isValidDate = (value) => value !== null && value !== "" && !Number.isNaN(new Date(value).getTime());
const isOptionalDateValid = (value) => value === undefined || value === null || value === "" || isValidDate(value);

exports.validateCreatePurchase = (body) => {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return "Purchase details are required.";
  }

  const errors = [];
  if (!mongoose.isValidObjectId(String(body.supplier || ""))) {
    errors.push("Select a valid supplier.");
  }
  if (!isValidDate(body.purchaseDate)) errors.push("Enter a valid purchase date.");
  if (body.paymentStatus !== undefined && !["Paid", "Partially paid", "Unpaid"].includes(body.paymentStatus)) {
    errors.push("Invalid payment status.");
  }
  if (!Array.isArray(body.items) || body.items.length === 0) {
    errors.push("Add at least one purchase item.");
  } else {
    body.items.forEach((item, index) => {
      if (!item || typeof item !== "object" || Array.isArray(item)) {
        errors.push(`Purchase item ${index + 1} must be an object.`);
        return;
      }
      const productId = String(item.productId || item.product || "");
      if (!mongoose.isValidObjectId(productId)) {
        errors.push(`Purchase item ${index + 1} has an invalid product.`);
      }
      const quantity = Number(item.quantity);
      if (!Number.isSafeInteger(quantity) || quantity < 1) {
        errors.push(`Purchase item ${index + 1} quantity must be a positive whole number.`);
      }
      const cost = Number(item.unitCost !== undefined ? item.unitCost : item.cost);
      if (!Number.isFinite(cost) || cost < 0) {
        errors.push(`Purchase item ${index + 1} cost must be a non-negative number.`);
      }
      if (item.batchNumber !== undefined && typeof item.batchNumber !== "string") {
        errors.push(`Purchase item ${index + 1} batch number must be text.`);
      }
      if (!isOptionalDateValid(item.expiryDate)) {
        errors.push(`Purchase item ${index + 1} has an invalid expiry date.`);
      }
      if (!isOptionalDateValid(item.manufacturingDate)) {
        errors.push(`Purchase item ${index + 1} has an invalid manufacturing date.`);
      }
    });
  }
  return errors;
};

exports.validateUpdatePurchase = (body) => {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return "Purchase updates are required.";
  }
  const errors = [];
  const allowedFields = new Set(["purchaseDate", "paymentStatus"]);
  for (const field of Object.keys(body)) {
    if (!allowedFields.has(field)) errors.push(`Unsupported purchase update field: ${field}.`);
  }
  if (body.purchaseDate !== undefined && !isValidDate(body.purchaseDate)) {
    errors.push("Enter a valid purchase date.");
  }
  if (body.paymentStatus !== undefined && !["Paid", "Partially paid", "Unpaid"].includes(body.paymentStatus)) {
    errors.push("Invalid payment status.");
  }
  if (body.purchaseDate === undefined && body.paymentStatus === undefined) {
    errors.push("Provide a purchase date or payment status to update.");
  }
  return errors;
};
