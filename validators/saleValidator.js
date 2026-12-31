const mongoose = require("mongoose");

exports.validateCreateSale = (body) => {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return "Sale details are required.";
  }

  const errors = [];
  if (!Array.isArray(body.items) || body.items.length === 0) {
    errors.push("Add at least one product to the sale.");
  } else {
    body.items.forEach((item, index) => {
      if (!item || typeof item !== "object" || Array.isArray(item)) {
        errors.push(`Sale item ${index + 1} must be an object.`);
        return;
      }
      if (!mongoose.isValidObjectId(String(item.productId || ""))) {
        errors.push(`Sale item ${index + 1} has an invalid product.`);
      }
      const quantity = Number(item.quantity);
      if (!Number.isInteger(quantity) || quantity < 1) {
        errors.push(`Sale item ${index + 1} quantity must be a positive whole number.`);
      }
      if (item.batchId && !mongoose.isValidObjectId(String(item.batchId))) {
        errors.push(`Sale item ${index + 1} has an invalid batch.`);
      }
    });
  }

  if (!["cash", "card", "mobile", "credit", "transfer"].includes(body.paymentMethod)) {
    errors.push("Select a valid payment method.");
  }
  if (body.paymentMethod === "credit" && !mongoose.isValidObjectId(String(body.customerId || ""))) {
    errors.push("Select a valid customer for credit sales.");
  }
  return errors;
};
