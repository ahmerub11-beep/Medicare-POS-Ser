const authController = require("./authController");

exports.listUsers = authController.listUsers;
exports.getUser = authController.getUser;
exports.updateUser = authController.updateUser;
exports.deleteUser = authController.deleteUser;
