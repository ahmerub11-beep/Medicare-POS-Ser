const isEmail = (value) =>
  typeof value === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

exports.validateUpdateUser = (body) => {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return "User details are required.";
  }
  const errors = [];
  if (body.name !== undefined && (typeof body.name !== "string" || !body.name.trim())) {
    errors.push("Name is required.");
  }
  if (body.email !== undefined && !isEmail(body.email)) {
    errors.push("Enter a valid email address.");
  }
  if (body.role !== undefined && !["superadmin", "manager", "staff"].includes(body.role)) {
    errors.push("Invalid role.");
  }
  if (body.status !== undefined && !["active", "inactive"].includes(body.status)) {
    errors.push("Invalid status.");
  }
  if (body.password !== undefined && body.password !== "") {
    if (typeof body.password !== "string" || body.password.length < 6) {
      errors.push("Password must be at least 6 characters.");
    }
    if (body.discountLimit !== undefined) {
      const discountLimit = Number(body.discountLimit);
      if (!Number.isFinite(discountLimit) || discountLimit < 0 || discountLimit > 100) {
        errors.push("Discount limit must be between 0 and 100 percent.");
      }
    }
  }
  return errors;
};
