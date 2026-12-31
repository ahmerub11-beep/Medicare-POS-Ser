const notificationService = require("../services/notificationService");

exports.listNotifications = async (req, res) => {
  try {
    const notifications = await notificationService.listNotifications(req.user?.id);
    return res.status(200).json({ success: true, notifications });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
