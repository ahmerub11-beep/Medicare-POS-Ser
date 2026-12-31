require("dotenv").config();
const express = require("express");
const app = express();
const cors = require("cors");
const { connectDB } = require("./config/db");


connectDB();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api/auth/users", require("./routes/userRoutes"));
app.use("/api/dashboard", require("./routes/dashboardRoutes"));
app.use("/api/products", require("./routes/productRoutes"));
app.use("/api/categories", require("./routes/categoryRoutes"));
app.use("/api/batches", require("./routes/batchRoutes"));
app.use("/api/purchases", require("./routes/purchaseRoutes"));
app.use("/api/purchase-returns", require("./routes/purchaseReturnRoutes"));
app.use("/api/sales", require("./routes/saleRoutes"));
app.use("/api/sales", require("./routes/saleReturnRoutes"));
app.use("/api/inventory", require("./routes/inventoryRoutes"));
app.use("/api/suppliers", require("./routes/supplierRoutes"));
app.use("/api/customers", require("./routes/customerRoutes"));
app.use("/api/expenses", require("./routes/expenseRoutes"));
app.use("/api/payments", require("./routes/paymentRoutes"));
app.use("/api/reports", require("./routes/reportRoutes"));
app.use("/api/notifications", require("./routes/notificationRoutes"));
app.use("/api/settings", require("./routes/settingRoutes"));
app.use("/api/shifts", require("./routes/shiftRoutes"));
app.use("/api/audit", require("./routes/auditRoutes"));

const port = process.env.PORT || 8000;

app.listen(port, () => {
    console.log(`Server is running on port ${port}`);
});