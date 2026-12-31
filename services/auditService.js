const mongoose = require("mongoose");
const AuditLog = require("../models/AuditLog");

exports.createAuditLog = async (entry, session) => {
  const log = new AuditLog({
    actor: entry.actor || null,
    action: entry.action,
    entity: entry.entity,
    entityId: entry.entityId || null,
    details: entry.details || {},
    ipAddress: entry.ipAddress || "",
    userAgent: entry.userAgent || "",
  });
  return log.save(session ? { session } : undefined);
};

exports.listAuditLogs = async ({ actor, entity, entityId, limit = 100 } = {}) => {
  const filter = {};
  if (actor) {
    if (!mongoose.isValidObjectId(actor)) {
      const error = new Error("Invalid actor ID.");
      error.statusCode = 400;
      throw error;
    }
    filter.actor = actor;
  }
  if (entity) filter.entity = entity;
  if (entityId) filter.entityId = entityId;

  const safeLimit = Number.isInteger(Number(limit))
    ? Math.max(1, Math.min(Number(limit), 500))
    : 100;
  return AuditLog.find(filter)
    .populate("actor", "name email")
    .sort({ createdAt: -1 })
    .limit(safeLimit)
    .lean();
};
