const authorizePermissions = (...permissions) => {
  if (!permissions.length || permissions.some((permission) => typeof permission !== "string" || !permission.trim())) {
    throw new TypeError("At least one valid permission is required.");
  }

  const requiredPermissions = permissions.map((permission) => permission.trim());

  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: "Not authorized. Please login." });
    }

    const grantedPermissions = Array.isArray(req.user.permissions) ? req.user.permissions : [];
    if (!requiredPermissions.every((permission) => grantedPermissions.includes(permission))) {
      return res.status(403).json({ success: false, message: "You do not have permission." });
    }

    return next();
  };
};

module.exports = authorizePermissions;
module.exports.authorizePermissions = authorizePermissions;
