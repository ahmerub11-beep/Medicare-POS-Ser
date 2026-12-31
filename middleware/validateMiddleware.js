const VALID_SOURCES = new Set(["body", "params", "query"]);

const validateMiddleware = (validator, source = "body") => {
  if (typeof validator !== "function") {
    throw new TypeError("A request validator function is required.");
  }
  if (!VALID_SOURCES.has(source)) {
    throw new TypeError("Validation source must be body, params, or query.");
  }

  return (req, res, next) => {
    try {
      const result = validator(req[source]);
      if (
        result === undefined ||
        result === null ||
        result === true ||
        (Array.isArray(result) && result.length === 0)
      ) {
        return next();
      }

      const errors = (Array.isArray(result) ? result : [result]).map((error) =>
        typeof error === "string" ? error : error?.message || String(error)
      );
      return res.status(400).json({
        success: false,
        message: "Validation failed.",
        errors,
      });
    } catch (error) {
      return next(error);
    }
  };
};

module.exports = validateMiddleware;
module.exports.validateMiddleware = validateMiddleware;
