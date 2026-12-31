const Product = require("../models/Product");
const expiryService = require("./expiryService");
const Notification = require("../models/Notification");

const LOW_STOCK_THRESHOLD = 10;

exports.createNotification = async (notification) => Notification.create(notification);

exports.listNotifications = async (userId) => {
  const [lowStockProducts, expiringBatches, storedNotifications] = await Promise.all([
    Product.find({
      status: "active",
      stock: { $lte: LOW_STOCK_THRESHOLD },
    })
      .select("name stock updatedAt")
      .sort({ stock: 1, name: 1 })
      .lean(),
    expiryService.listExpiringBatches(),
    Notification.find({ $or: [{ user: null }, ...(userId ? [{ user: userId }] : [])] })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean(),
  ]);

  const stockNotifications = lowStockProducts.map((product) => ({
    id: `stock-${product._id}`,
    type: product.stock === 0 ? "out-of-stock" : "low-stock",
    title: product.stock === 0 ? "Out of stock" : "Low stock",
    message: `${product.name} has ${product.stock} units in stock.`,
    read: false,
    createdAt: product.updatedAt,
  }));
  const expiryNotifications = expiringBatches.map((batch) => {
    const expired = new Date(batch.expiryDate) < new Date();
    return {
      id: `expiry-${batch._id}`,
      type: "expiry",
      title: expired ? "Expired batch" : "Expiring soon",
      message: `${batch.product ? batch.product.name : "A product"} batch ${batch.batchNumber} ${
        expired ? "expired" : "expires"
      } on ${new Date(batch.expiryDate).toLocaleDateString()}.`,
      read: false,
      createdAt: batch.expiryDate,
      entityId: batch._id,
    };
  });

  return [...storedNotifications, ...stockNotifications, ...expiryNotifications]
    .sort((left, right) => new Date(right.createdAt) - new Date(left.createdAt));
};
