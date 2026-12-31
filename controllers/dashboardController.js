const Sale = require("../models/Sale");
const Payment = require("../models/Payment");
const Product = require("../models/Product");
const User = require("../models/User");
const Customer = require("../models/Customer");
const Purchase = require("../models/Purchase");
const Batch = require("../models/Batch");
const Expense = require("../models/Expense");
const Supplier = require("../models/Supplier");
const mongoose = require("mongoose");

const parseDashboardDate = (value) => {
  if (!value) return new Date();

  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value));
  if (!match) return null;

  const [, year, month, day] = match.map(Number);
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  return date;
};

const startOfDay = (date) => {
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  return start;
};

const endOfDay = (date) => {
  const end = new Date(date);
  end.setHours(23, 59, 59, 999);
  return end;
};

const formatDateKey = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

exports.getDashboardSummary = async (req, res) => {
  try {
    const selectedDate = parseDashboardDate(req.query.date);
    if (!selectedDate) {
      return res.status(400).json({ success: false, message: "Invalid dashboard date" });
    }

    const selectedDayStart = startOfDay(selectedDate);
    const selectedDayEnd = endOfDay(selectedDate);
    const selectedWeekStart = startOfDay(selectedDate);
    const weekDay = selectedWeekStart.getDay();
    selectedWeekStart.setDate(
      selectedWeekStart.getDate() - (weekDay === 0 ? 6 : weekDay - 1)
    );
    const selectedWeekEnd = endOfDay(selectedWeekStart);
    selectedWeekEnd.setDate(selectedWeekEnd.getDate() + 6);
    const selectedMonthStart = new Date(
      selectedDate.getFullYear(),
      selectedDate.getMonth(),
      1
    );
    const selectedMonthEnd = endOfDay(
      new Date(selectedDate.getFullYear(), selectedDate.getMonth() + 1, 0)
    );
    const selectedYearStart = new Date(selectedDate.getFullYear(), 0, 1);
    const selectedYearEnd = endOfDay(
      new Date(selectedDate.getFullYear(), 11, 31)
    );

    const role = String(req.user?.role || "").trim().toLowerCase();
    const staffFilter = role === "staff" ? { cashier: req.user.id } : {};

    const [
      teamMembers,
      managers,
      staff,
      activeProducts,
      lowStock,
      outOfStock,
      totalCustomers,
      expiredBatches,
      expiringBatches,
      lowStockProducts,
    ] = await Promise.all([
      User.countDocuments({ status: "active" }),
      User.countDocuments({ role: "manager", status: "active" }),
      User.countDocuments({ role: "staff", status: "active" }),
      Product.countDocuments({ status: "active" }),
      Product.countDocuments({ status: "active", stock: { $lte: 10 } }),
      Product.countDocuments({ status: "active", stock: 0 }),
      Customer.countDocuments({ status: "active" }),
      Batch.countDocuments({ status: "active", expiryDate: { $ne: null, $lt: new Date() } }),
      Batch.countDocuments({
        status: "active",
        expiryDate: { $ne: null, $gte: new Date(), $lte: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000) },
      }),
      Product.find({ status: "active", stock: { $lte: 10 } })
        .select("name stock")
        .sort({ stock: 1 })
        .limit(12)
        .lean(),
    ]);
    const selectedDaySaleFilter = {
      ...staffFilter,
      status: "completed",
      createdAt: { $gte: selectedDayStart, $lte: selectedDayEnd },
    };

    const [
      todaySales,
      todaySaleRows,
      pendingPayments,
      allCompletedSales,
      allPurchases,
      topSellingRows,
      recentSales,
      recentPayments,
      paymentTotals,
      expiryRows,
      recentPurchases,
      supplierOutstandingPurchases,
      customerCreditRows,
      staffPerformanceRows,
      recentExpenses,
      dailySales,
      weeklySales,
      inventoryBatches,
      inventoryProducts,
      allExpenses,
    ] = await Promise.all([
      Sale.countDocuments(selectedDaySaleFilter),
      Sale.find(selectedDaySaleFilter).select("total paymentMethod").lean(),
      role === "staff"
        ? Sale.countDocuments({
            cashier: req.user.id,
            status: "completed",
            paymentMethod: "credit",
            createdAt: { $gte: selectedDayStart, $lte: selectedDayEnd },
          })
        : Payment.countDocuments({ status: "pending", type: "incoming" }),
      Sale.find(staffFilter.cashier ? { ...staffFilter, status: "completed" } : { status: "completed" })
        .select("total createdAt status items cashier")
        .lean(),
      Purchase.find({ status: { $ne: "Returned" } })
        .select("total items status purchaseDate")
        .lean(),
      Sale.aggregate([
        {
          $match: {
            ...(staffFilter.cashier ? staffFilter : {}),
            status: "completed",
            createdAt: { $gte: selectedDayStart, $lte: selectedDayEnd },
          },
        },
        { $unwind: "$items" },
        {
          $group: {
            _id: "$items.name",
            quantity: { $sum: "$items.quantity" },
            sales: { $sum: "$items.subtotal" },
          },
        },
        { $sort: { sales: -1 } },
        { $limit: 5 },
      ]),
      Sale.find({
        ...(staffFilter.cashier ? staffFilter : {}),
        status: "completed",
        createdAt: { $gte: selectedDayStart, $lte: selectedDayEnd },
      })
        .select("invoiceNumber total paymentMethod createdAt")
        .sort({ createdAt: -1 })
        .lean(),
      Payment.find({
        type: "incoming",
        $or: [
          { paidAt: { $gte: selectedDayStart, $lte: selectedDayEnd } },
          {
            paidAt: null,
            createdAt: { $gte: selectedDayStart, $lte: selectedDayEnd },
          },
        ],
      })
        .select("paymentNumber reference amount status paidAt createdAt")
        .sort({ paidAt: -1, createdAt: -1 })
        .lean(),
      Payment.aggregate([
        {
          $match: {
            type: "incoming",
            $or: [
              { paidAt: { $gte: selectedDayStart, $lte: selectedDayEnd } },
              {
                paidAt: null,
                createdAt: { $gte: selectedDayStart, $lte: selectedDayEnd },
              },
            ],
          },
        },
        {
          $group: {
            _id: "$status",
            total: { $sum: "$amount" },
          },
        },
      ]),
      Batch.find({
        status: "active",
        expiryDate: { $ne: null, $lte: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000) },
      })
        .populate("product", "name")
        .select("batchNumber expiryDate quantity product")
        .sort({ expiryDate: 1 })
        .limit(5)
        .lean(),
      Purchase.find({
        status: { $ne: "Returned" },
        purchaseDate: { $gte: selectedDayStart, $lte: selectedDayEnd },
      })
        .select("reference supplierName purchaseDate total paymentStatus")
        .populate("supplier", "name")
        .sort({ purchaseDate: -1 })
        .lean(),
      Purchase.find({
        status: { $ne: "Returned" },
        paymentStatus: { $ne: "Paid" },
      })
        .select("supplierName total paymentStatus")
        .lean(),
      Customer.aggregate([
        { $match: { status: "active" } },
        { $unwind: { path: "$ledger", preserveNullAndEmptyArrays: true } },
        {
          $group: {
            _id: "$name",
            balance: {
              $sum: {
                $subtract: [
                  { $ifNull: ["$ledger.debit", 0] },
                  { $ifNull: ["$ledger.credit", 0] },
                ],
              },
            },
          },
        },
        { $match: { balance: { $gt: 0 } } },
        { $sort: { balance: -1 } },
        { $limit: 5 },
      ]),
      Sale.aggregate([
        {
          $match: {
            status: "completed",
            createdAt: { $gte: selectedDayStart, $lte: selectedDayEnd },
          },
        },
        {
          $group: {
            _id: "$cashier",
            sales: { $sum: "$total" },
            orders: { $sum: 1 },
          },
        },
        { $sort: { sales: -1 } },
        { $limit: 5 },
        {
          $lookup: {
            from: "users",
            localField: "_id",
            foreignField: "_id",
            as: "staff",
          },
        },
        { $unwind: { path: "$staff", preserveNullAndEmptyArrays: true } },
      ]),
      Expense.find({
        status: "active",
        expenseDate: { $gte: selectedDayStart, $lte: selectedDayEnd },
      })
        .select("title amount expenseDate paymentMethod reference")
        .populate("category", "name")
        .sort({ expenseDate: -1 })
        .lean(),
      Sale.find({
        ...(staffFilter.cashier ? staffFilter : {}),
        status: "completed",
        createdAt: {
          $gte: new Date(selectedDate.getFullYear(), selectedDate.getMonth(), selectedDate.getDate() - 13),
          $lte: selectedDayEnd,
        },
      })
        .select("total createdAt")
        .lean(),
      Sale.find({
        ...(staffFilter.cashier ? staffFilter : {}),
        status: "completed",
        createdAt: {
          $gte: new Date(selectedDate.getFullYear(), selectedDate.getMonth(), selectedDate.getDate() - 55),
          $lte: selectedDayEnd,
        },
      })
        .select("total createdAt")
        .lean(),
      Batch.find({ status: "active" }).select("quantity unitCost").lean(),
      Product.find({ status: "active" }).select("name price stock").lean(),
      Expense.find({ status: "active" }).select("amount expenseDate").lean(),
    ]);

    let todayCollection = 0;
    if (role === "staff") {
      const collectedPayments = await Payment.aggregate([
        {
          $match: {
            recordedBy: new mongoose.Types.ObjectId(req.user.id),
            type: "incoming",
            status: "completed",
            paidAt: { $gte: selectedDayStart, $lte: selectedDayEnd },
          },
        },
        { $group: { _id: null, total: { $sum: "$amount" } } },
      ]);
      todayCollection = collectedPayments[0]?.total || 0;

      if (todayCollection === 0) {
        todayCollection = todaySaleRows
          .filter((sale) => sale.paymentMethod !== "credit")
          .reduce((sum, sale) => sum + Number(sale.total || 0), 0);
      }
    } else {
      const collectionRows = await Payment.aggregate([
        {
          $match: {
            type: "incoming",
            status: "completed",
            paidAt: { $gte: selectedDayStart, $lte: selectedDayEnd },
          },
        },
        { $group: { _id: null, total: { $sum: "$amount" } } },
      ]);
      todayCollection = collectionRows[0]?.total || 0;
    }

    const salesToday = todaySaleRows.reduce(
      (sum, sale) => sum + Number(sale.total || 0),
      0
    );
    const selectedDateCreditAmount = todaySaleRows
      .filter((sale) => sale.paymentMethod === "credit")
      .reduce((sum, sale) => sum + Number(sale.total || 0), 0);

    const monthlySales = await Sale.find({
      ...(role === "staff" ? { cashier: req.user.id } : {}),
      status: "completed",
      createdAt: {
        $gte: selectedYearStart,
        $lte: selectedYearEnd,
      },
    })
      .select("total createdAt")
      .lean();

    const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const monthlyMap = new Map();
    monthlySales.forEach((sale) => {
      const date = new Date(sale.createdAt);
      if (Number.isNaN(date.getTime())) return;
      const month = monthNames[date.getMonth()];
      const current = monthlyMap.get(month) || { month, sales: 0, orders: 0 };
      current.sales += Number(sale.total || 0);
      current.orders += 1;
      monthlyMap.set(month, current);
    });

    const salesData = monthNames
      .map((month) => monthlyMap.get(month))
      .filter(Boolean);

    const dailyMap = new Map();
    for (let index = 13; index >= 0; index -= 1) {
      const date = new Date(selectedDate);
      date.setHours(0, 0, 0, 0);
      date.setDate(date.getDate() - index);
      const key = formatDateKey(date);
      dailyMap.set(key, { day: date.toLocaleDateString("en-US", { month: "short", day: "numeric" }), sales: 0 });
    }
    dailySales.forEach((sale) => {
      const key = formatDateKey(new Date(sale.createdAt));
      if (dailyMap.has(key)) dailyMap.get(key).sales += Number(sale.total || 0);
    });
    const dailySalesData = Array.from(dailyMap.values());

    const weeklySalesData = [];
    for (let index = 7; index >= 0; index -= 1) {
      const end = new Date(selectedDate);
      end.setHours(23, 59, 59, 999);
      end.setDate(end.getDate() - index * 7);
      const start = new Date(end);
      start.setHours(0, 0, 0, 0);
      start.setDate(start.getDate() - 6);
      const total = weeklySales
        .filter((sale) => {
          const date = new Date(sale.createdAt);
          return date >= start && date <= end;
        })
        .reduce((sum, sale) => sum + Number(sale.total || 0), 0);
      weeklySalesData.push({
        week: start.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
        sales: total,
      });
    }

    const selectedPeriodSales = allCompletedSales.filter(
      (sale) =>
        new Date(sale.createdAt) >= selectedDayStart &&
        new Date(sale.createdAt) <= selectedDayEnd
    );
    const selectedPeriodPurchases = allPurchases.filter(
      (purchase) =>
        new Date(purchase.purchaseDate) >= selectedDayStart &&
        new Date(purchase.purchaseDate) <= selectedDayEnd
    );
    const selectedPeriodExpenses = allExpenses.filter(
      (expense) =>
        new Date(expense.expenseDate) >= selectedDayStart &&
        new Date(expense.expenseDate) <= selectedDayEnd
    );

    const totalRevenue = selectedPeriodSales.reduce(
      (sum, sale) => sum + Number(sale.total || 0),
      0
    );
    const totalPurchases = selectedPeriodPurchases.reduce(
      (sum, purchase) => sum + Number(purchase.total || 0),
      0
    );
    const totalExpenses = selectedPeriodExpenses.reduce(
      (sum, expense) => sum + Number(expense.amount || 0),
      0
    );

    const purchaseCostMap = new Map();
    allPurchases.forEach((purchase) => {
      (purchase.items || []).forEach((item) => {
        const productId = String(item.product || "");
        const quantity = Number(item.quantity || 0);
        const cost = Number(item.cost || 0);
        if (!productId || quantity <= 0) return;
        const current = purchaseCostMap.get(productId) || { quantity: 0, cost: 0 };
        current.quantity += quantity;
        current.cost += quantity * cost;
        purchaseCostMap.set(productId, current);
      });
    });

    const productPriceMap = new Map(
      inventoryProducts.map((product) => [String(product._id), Number(product.price || 0)])
    );
    let costOfGoodsSold = 0;
    selectedPeriodSales.forEach((sale) => {
      (sale.items || []).forEach((item) => {
        const productId = String(item.product || "");
        const quantity = Number(item.quantity || 0);
        const purchaseCost = purchaseCostMap.get(productId);
        const unitCost = purchaseCost && purchaseCost.quantity > 0
          ? purchaseCost.cost / purchaseCost.quantity
          : productPriceMap.get(productId) || 0;
        costOfGoodsSold += quantity * unitCost;
      });
    });

    const grossProfit = Math.max(0, totalRevenue - costOfGoodsSold);
    const netProfit = grossProfit - totalExpenses;
    const grossMargin = totalRevenue > 0 ? (grossProfit / totalRevenue) * 100 : 0;
    const netMargin = totalRevenue > 0 ? (netProfit / totalRevenue) * 100 : 0;

    const inventoryValuation = inventoryBatches.reduce(
      (sum, batch) => sum + Number(batch.quantity || 0) * Number(batch.unitCost || 0),
      0
    );

    const salesInPeriod = (start, end) => allCompletedSales
      .filter(
        (sale) =>
          new Date(sale.createdAt) >= start &&
          new Date(sale.createdAt) <= end
      )
      .reduce((sum, sale) => sum + Number(sale.total || 0), 0);

    const salesPeriods = {
      daily: salesInPeriod(selectedDayStart, selectedDayEnd),
      weekly: salesInPeriod(selectedWeekStart, selectedWeekEnd),
      monthly: salesInPeriod(selectedMonthStart, selectedMonthEnd),
      yearly: salesInPeriod(selectedYearStart, selectedYearEnd),
    };

    const paymentMap = paymentTotals.reduce((map, row) => {
      map[row._id] = Number(row.total || 0);
      return map;
    }, {});
    const receivedPayments = paymentMap.completed || 0;
    const pendingPaymentAmount = paymentMap.pending || 0;
    const overduePaymentAmount = pendingPaymentAmount;

    const topSellingMedicines = topSellingRows.map((row) => ({
      name: row._id || "Unknown",
      quantity: Number(row.quantity || 0),
      sales: Number(row.sales || 0),
    }));

    const stockSummary = {
      total: activeProducts,
      inStock: activeProducts - lowStock,
      lowStock,
      outOfStock,
      expired: expiredBatches,
    };

    const supplierMap = new Map();
    supplierOutstandingPurchases.forEach((purchase) => {
      const name = purchase.supplierName || "Unknown supplier";
      supplierMap.set(name, (supplierMap.get(name) || 0) + Number(purchase.total || 0));
    });
    const supplierOutstanding = Array.from(supplierMap, ([name, amount]) => ({
      name,
      amount,
    })).sort((a, b) => b.amount - a.amount).slice(0, 5);

    const customerOutstanding = customerCreditRows
      .map((row) => ({
        name: row._id || "Unknown customer",
        amount: Number(row.balance || 0),
      }))
      .filter((row) => row.amount > 0);

    const staffPerformance = staffPerformanceRows.map((row) => ({
      name: row.staff?.name || "Unknown staff",
      sales: Number(row.sales || 0),
      orders: Number(row.orders || 0),
    }));

    const yearlySalesData = [];
    for (let yearOffset = 4; yearOffset >= 0; yearOffset -= 1) {
      const year = selectedDate.getFullYear() - yearOffset;
      const total = allCompletedSales
        .filter((sale) => new Date(sale.createdAt).getFullYear() === year)
        .reduce((sum, sale) => sum + Number(sale.total || 0), 0);
      yearlySalesData.push({ year: String(year), sales: total });
    }

    const recentPurchaseRows = recentPurchases.map((purchase) => ({
      id: purchase.reference,
      supplier: purchase.supplier?.name || purchase.supplierName || "Unknown supplier",
      amount: Number(purchase.total || 0),
      status: purchase.paymentStatus,
      date: purchase.purchaseDate,
    }));

    const expenseRows = recentExpenses.map((expense) => ({
      title: expense.title,
      category: expense.category?.name || "Uncategorized",
      amount: Number(expense.amount || 0),
      method: expense.paymentMethod,
      date: expense.expenseDate,
    }));

    const managerPerformance = staffPerformanceRows
      .filter((row) => row.staff?.role === "manager")
      .map((row) => ({
        name: row.staff?.name || "Unknown manager",
        sales: Number(row.sales || 0),
        orders: Number(row.orders || 0),
      }));
    const cashiersPerformance = staffPerformanceRows
      .filter((row) => row.staff?.role !== "manager")
      .map((row) => ({
        name: row.staff?.name || "Unknown staff",
        sales: Number(row.sales || 0),
        orders: Number(row.orders || 0),
      }));

    return res.status(200).json({
      success: true,
      data: {
        teamMembers,
        managers,
        staff,
        activeProducts,
        lowStock,
        salesToday,
        ordersToday: todaySales,
        pendingPayments,
        pendingPaymentAmount:
          role === "staff" ? selectedDateCreditAmount : pendingPaymentAmount,
        pendingTasks: pendingPayments,
        todayCollection,
        salesData,
        totalRevenue,
        totalPurchases,
        totalExpenses,
        grossProfit,
        netProfit,
        grossMargin,
        netMargin,
        costOfGoodsSold,
        inventoryValuation,
        salesPeriods,
        grossTransactions: selectedPeriodSales.length,
        totalCustomers,
        dailySalesData,
        weeklySalesData,
        yearlySalesData,
        recentPurchases: recentPurchaseRows,
        supplierOutstanding,
        customerOutstanding,
        staffPerformance,
        cashiersPerformance,
        managerPerformance,
        recentExpenses: expenseRows,
        selectedDate: formatDateKey(selectedDate),
        topSellingMedicines,
        stockSummary,
        expiringBatches,
        expiryRows: expiryRows.map((batch) => ({
          id: batch._id,
          name: batch.product?.name || "Unknown medicine",
          batchNumber: batch.batchNumber,
          expiryDate: batch.expiryDate,
          quantity: Number(batch.quantity || 0),
        })),
        recentSales: recentSales.map((sale) => ({
          id: sale.invoiceNumber,
          type: "Sale",
          amount: Number(sale.total || 0),
          date: sale.createdAt,
        })),
        recentPayments: recentPayments.map((payment) => ({
          id: payment.paymentNumber || payment.reference || payment._id,
          type: payment.status === "pending" ? "Pending" : "Payment",
          amount: Number(payment.amount || 0),
          date: payment.paidAt || payment.createdAt,
        })),
        paymentSummary: {
          received: receivedPayments,
          pending: pendingPaymentAmount,
          overdue: overduePaymentAmount,
        },
        stockItems: lowStockProducts.map((product) => ({
          name: product.name,
          stock: Number(product.stock || 0),
        })),
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
