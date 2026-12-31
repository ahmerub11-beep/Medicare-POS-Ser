const isEmail = (value) =>
  typeof value === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

exports.validateLogin = (body) => {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return "Login details are required.";
  }
  const errors = [];
  if (!isEmail(body.email)) errors.push("Enter a valid email address.");
  if (typeof body.password !== "string" || !body.password) {
    errors.push("Password is required.");
  }
  return errors;
};

exports.validateRegister = (body) => {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return "User details are required.";
  }
  const errors = [];
  if (typeof body.name !== "string" || !body.name.trim()) errors.push("Name is required.");
  if (!isEmail(body.email)) errors.push("Enter a valid email address.");
  if (typeof body.password !== "string" || body.password.length < 6) {
    errors.push("Password must be at least 6 characters.");
  }
  if (!["manager", "staff"].includes(body.role)) errors.push("Invalid role.");
  return errors;
};
