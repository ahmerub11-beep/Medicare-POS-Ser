const Category = require("../models/Category");

exports.listCategories = async (req, res) => {
  try {
    const categories = await Category.find({ status: "active" })
      .select("name description status createdAt")
      .sort({ name: 1 })
      .lean();

    return res.status(200).json({ success: true, categories });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.createCategory = async (req, res) => {
  const body = req.body;
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const description =
    typeof body?.description === "string" ? body.description.trim() : "";

  if (!name) {
    return res.status(400).json({ success: false, message: "Category name is required" });
  }
  if (name.length > 80) {
    return res.status(400).json({ success: false, message: "Category name must be 80 characters or fewer" });
  }

  try {
    const savedCategory = await Category.create({
      name,
      nameKey: name.toLowerCase(),
      description,
    });

    const category = {
      _id: savedCategory._id,
      name: savedCategory.name,
      description: savedCategory.description,
      status: savedCategory.status,
      createdAt: savedCategory.createdAt,
    };

    return res.status(201).json({ success: true, category });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "A category with this name already exists",
      });
    }

    return res.status(500).json({ success: false, message: error.message });
  }
};
