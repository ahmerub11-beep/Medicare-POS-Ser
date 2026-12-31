const isEmail = (value) =>
  typeof value === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

exports.validateCreateCustomer = (body) => {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return "Customer details are required.";
  }

  const errors = [];
  if (typeof body.name !== "string" || !body.name.trim()) {
    errors.push("Customer name is required.");
  } else if (body.name.trim().length > 120) {
    errors.push("Customer name must be 120 characters or fewer.");
  }
  if (body.phone !== undefined && (typeof body.phone !== "string" || body.phone.length > 40)) {
    errors.push("Phone must be 40 characters or fewer.");
  }
  if (body.email !== undefined) {
    if (typeof body.email !== "string" || body.email.length > 160 || (body.email && !isEmail(body.email))) {
      errors.push("Enter a valid email address of 160 characters or fewer.");
    }
  }
  if (body.address !== undefined && (typeof body.address !== "string" || body.address.length > 500)) {
    errors.push("Address must be 500 characters or fewer.");
  }
  if (body.creditLimit !== undefined) {
    const creditLimit = Number(body.creditLimit);
    if (!Number.isFinite(creditLimit) || creditLimit < 0) {
      errors.push("Credit limit must be zero or greater.");
    }
  }
  return errors;
};

exports.validateLedgerEntry = (body) => {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return "Ledger entry details are required.";
  }

  const errors = [];
  if (!["sale", "payment", "credit", "adjustment"].includes(body.type)) {
    errors.push("Invalid ledger entry type.");
  }
  const debit = body.debit === undefined || body.debit === "" ? 0 : Number(body.debit);
  const credit = body.credit === undefined || body.credit === "" ? 0 : Number(body.credit);
  if (
    !Number.isFinite(debit) ||
    !Number.isFinite(credit) ||
    debit < 0 ||
    credit < 0 ||
    (debit === 0 && credit === 0)
  ) {
    errors.push("Enter a non-negative debit or credit amount.");
  }
  for (const field of ["reference", "description"]) {
    if (body[field] !== undefined && typeof body[field] !== "string") {
      errors.push(`${field === "reference" ? "Reference" : "Description"} must be text.`);
    }
  }
  return errors;
};
