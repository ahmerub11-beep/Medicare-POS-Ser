const { authorize } = require("./authMiddleware");

const normalizeRole = (role) =>
  String(role || "").trim().toLowerCase().replace(/[\s_-]+/g, "");

const authorizeRoles = (...roles) => {
  const normalizedRoles = roles.map(normalizeRole);
  if (!normalizedRoles.length || normalizedRoles.some((role) => !role)) {
    throw new TypeError("At least one valid role is required.");
  }
  return authorize(...normalizedRoles);
};

module.exports = authorizeRoles;
module.exports.authorizeRoles = authorizeRoles;
