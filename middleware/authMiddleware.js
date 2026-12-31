
const jwt = require("jsonwebtoken");
const User = require("../models/User");

const protect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Not authorized. Please login.",
      });
    }

    const token = authHeader.split(" ")[1];

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    req.user = {
      id: decoded.id,
      role: decoded.role,
    };

    next();

  } catch (error) {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired token",
    });
  }
};

const optionalProtect = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    return next();
  }

  if (!authHeader.startsWith("Bearer ")) {
    return res.status(401).json({
      success: false,
      message: "Invalid authorization header",
    });
  }

  try {
    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    req.user = {
      id: decoded.id,
      role: decoded.role,
    };

    return next();
  } catch (error) {
    req.user = undefined;
    return next();
  }
};

const authorize = (...roles) => {
  return async (req, res, next) => {
    try {
      const user = await User.findById(req.user.id).select("role status").lean();
      if (!user || user.status !== "active") {
        return res.status(401).json({
          success: false,
          message: "Account is unavailable. Please login again.",
        });
      }

      const currentRole = String(user.role || "").trim().toLowerCase().replace(/[\s_-]+/g, "");
      req.user.role = currentRole;
      if (!roles.includes(currentRole)) {
        return res.status(403).json({
          success: false,
          message: "You do not have permission",
        });
      }

      return next();
    } catch (error) {
      return res.status(500).json({
        success: false,
        message: "Unable to verify your permissions",
      });
    }
  };
};

const authorizeManagerPermission = (permission) => async (req, res, next) => {
  try {
    if (String(req.user.role).toLowerCase() !== "manager") return next();
    const user = await User.findById(req.user.id).select("managerPermissions").lean();
    const permissions = user?.managerPermissions || {};
    if (permissions[permission] === false) {
      return res.status(403).json({ success: false, message: "This manager permission is disabled." });
    }
    return next();
  } catch (error) {
    return res.status(500).json({ success: false, message: "Unable to verify manager permissions." });
  }
};

module.exports = { protect, optionalProtect, authorize, authorizeManagerPermission };
