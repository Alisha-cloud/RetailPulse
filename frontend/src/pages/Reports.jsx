
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  FileSpreadsheet,
  Download,
  RefreshCw,
  IndianRupee,
  ShoppingBag,
  TrendingUp,
  Package,
  AlertCircle,
} from "lucide-react";

import {
  getDailySales,
  getProductPerformance,
} from "../services/api";

const currency = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value || 0));

const formatNumber = (value) =>
  Number(value || 0).toLocaleString("en-IN");

const formatDate = (value) => {
  if (!value) return "-";
  return new Date(value).toLocaleDateString("en-IN");
};

function MetricCard({ title, value, subtitle, icon: Icon }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-500">{title}</p>
        <div className="rounded-lg bg-emerald-50 p-3 text-emerald-700">
          <Icon size={21} />
        </div>
      </div>
      <h2 className="mt-4 text-2xl font-bold text-slate-900">{value}</h2>
      <p className="mt-2 text-xs text-slate-500">{subtitle}</p>
    </div>
  );
}

function downloadCSV(filename, headers, rows) {
  const escapeCSV = (value) => {
    const text = String(value ?? "");
    return `"${text.replace(/"/g, '""')}"`;
  };

  const csv = [
    headers.map(escapeCSV).join(","),
    ...rows.map((row) => row.map(escapeCSV).join(",")),
  ].join("\n");

  const blob = new Blob(["\uFEFF" + csv], {
    type: "text/csv;charset=utf-8;",
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();

  URL.revokeObjectURL(url);
}

export default function Reports() {
  const [sales, setSales] = useState([]);
  const [products, setProducts] = useState([]);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadReports = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const params = {};
      if (startDate) params.start_date = startDate;
      if (endDate) params.end_date = endDate;

      const [salesResponse, productsResponse] = await Promise.all([
        getDailySales(params),
        getProductPerformance(),
      ]);

      setSales(Array.isArray(salesResponse.data) ? salesResponse.data : []);
      setProducts(
        Array.isArray(productsResponse.data) ? productsResponse.data : []
      );
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "Unable to load business reports. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const summary = useMemo(
    () =>
      sales.reduce(
        (totals, item) => ({
          revenue: totals.revenue + Number(item.revenue || 0),
          orders: totals.orders + Number(item.total_orders || 0),
          profit: totals.profit + Number(item.gross_profit || 0),
          cost: totals.cost + Number(item.cost || 0),
        }),
        { revenue: 0, orders: 0, profit: 0, cost: 0 }
      ),
    [sales]
  );

  const exportSalesReport = () => {
    downloadCSV(
      "RetailPulse_Sales_Report.csv",
      ["Date", "Revenue", "Orders", "Product Cost", "Gross Profit"],
      sales.map((item) => [
        item.sales_date,
        item.revenue,
        item.total_orders,
        item.cost,
        item.gross_profit,
      ])
    );
  };

  const exportProductReport = () => {
    downloadCSV(
      "RetailPulse_Product_Performance.csv",
      [
        "Product ID",
        "Product Name",
        "Category",
        "Units Sold",
        "Returned Units",
        "Net Units Sold",
        "Revenue",
        "Total Cost",
        "Gross Profit",
      ],
      products.map((item) => [
        item.product_id,
        item.product_name,
        item.category_name,
        item.units_sold,
        item.returned_units,
        item.net_units_sold,
        item.revenue,
        item.total_cost,
        item.gross_profit,
      ])
    );
  };

  const exportCompleteReport = () => {
    downloadCSV(
      "RetailPulse_Complete_Business_Report.csv",
      [
        "Product ID",
        "Product Name",
        "Category",
        "Units Sold",
        "Returned Units",
        "Net Units Sold",
        "Revenue",
        "Total Cost",
        "Gross Profit",
      ],
      products.map((item) => [
        item.product_id,
        item.product_name,
        item.category_name,
        item.units_sold,
        item.returned_units,
        item.net_units_sold,
        item.revenue,
        item.total_cost,
        item.gross_profit,
      ])
    );
  };

  if (loading) {
    return (
      <div className="flex min-h-80 items-center justify-center text-slate-500">
        <RefreshCw className="mr-3 animate-spin" size={20} />
        Generating business reports...
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-red-200 bg-white p-6">
        <div className="flex items-center gap-2 font-semibold text-red-700">
          <AlertCircle size={20} />
          Reports unavailable
        </div>
        <p className="mt-2 text-sm text-slate-600">{error}</p>
        <button
          onClick={loadReports}
          className="mt-4 rounded-lg bg-emerald-700 px-4 py-2 text-sm text-white"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm text-slate-500">
            Generate, review and export business performance data
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">
            Business Reports
          </h1>
        </div>

        <button
          onClick={loadReports}
          className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {/* Date filters */}
      <section className="flex flex-wrap items-end gap-4 rounded-xl border border-slate-200 bg-white p-5">
        <div>
          <label className="mb-2 block text-sm font-medium text-slate-600">
            Start Date
          </label>
          <input
            type="date"
            value={startDate}
            max={endDate || undefined}
            onChange={(e) => setStartDate(e.target.value)}
            className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="mb-2 block text-sm font-medium text-slate-600">
            End Date
          </label>
          <input
            type="date"
            value={endDate}
            min={startDate || undefined}
            onChange={(e) => setEndDate(e.target.value)}
            className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
        </div>

        <button
          onClick={() => {
            setStartDate("");
            setEndDate("");
          }}
          className="rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-600 hover:bg-slate-50"
        >
          Clear Dates
        </button>

        <p className="text-xs text-slate-400">
          Date filters apply to the sales report. Product performance is all-time.
        </p>
      </section>

      {/* Summary */}
      <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          title="Total Revenue"
          value={currency(summary.revenue)}
          subtitle="For selected date range"
          icon={IndianRupee}
        />
        <MetricCard
          title="Total Orders"
          value={formatNumber(summary.orders)}
          subtitle="For selected date range"
          icon={ShoppingBag}
        />
        <MetricCard
          title="Gross Profit"
          value={currency(summary.profit)}
          subtitle="For selected date range"
          icon={TrendingUp}
        />
        <MetricCard
          title="Product Cost"
          value={currency(summary.cost)}
          subtitle="For selected date range"
          icon={Package}
        />
      </section>

      {/* Report download cards */}
      <section>
        <div className="mb-4">
          <h2 className="text-lg font-semibold text-slate-900">
            Download Reports
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Export your business data in CSV format for Excel.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {[
            {
              title: "Sales Report",
              description: "Daily revenue, orders, cost and gross profit.",
              action: exportSalesReport,
            },
            {
              title: "Product Performance",
              description: "Product-wise sales, returns and profitability.",
              action: exportProductReport,
            },
            {
              title: "Complete Report",
              description: "Export the complete product performance dataset.",
              action: exportCompleteReport,
            },
          ].map((report) => (
            <div
              key={report.title}
              className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                <FileSpreadsheet size={23} />
              </div>

              <h3 className="mt-4 font-semibold text-slate-900">
                {report.title}
              </h3>
              <p className="mt-2 min-h-10 text-sm text-slate-500">
                {report.description}
              </p>

              <button
                onClick={report.action}
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-800"
              >
                <Download size={16} />
                Export CSV
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Daily sales report */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold text-slate-900">Daily Sales Report</h2>
            <p className="mt-1 text-sm text-slate-500">
              Daily financial performance
            </p>
          </div>
          <button
            onClick={exportSalesReport}
            className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm hover:bg-slate-50"
          >
            <Download size={15} />
            Export
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[650px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <th className="pb-3">Date</th>
                <th className="pb-3">Revenue</th>
                <th className="pb-3">Orders</th>
                <th className="pb-3">Product Cost</th>
                <th className="pb-3">Gross Profit</th>
              </tr>
            </thead>
            <tbody>
              {sales.map((item, index) => (
                <tr
                  key={`${item.sales_date}-${index}`}
                  className="border-b border-slate-100"
                >
                  <td className="py-4">{formatDate(item.sales_date)}</td>
                  <td className="py-4">{currency(item.revenue)}</td>
                  <td className="py-4">{formatNumber(item.total_orders)}</td>
                  <td className="py-4">{currency(item.cost)}</td>
                  <td className="py-4 font-semibold text-emerald-700">
                    {currency(item.gross_profit)}
                  </td>
                </tr>
              ))}

              {sales.length === 0 && (
                <tr>
                  <td colSpan="5" className="py-10 text-center text-slate-400">
                    No sales records found for this date range.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Product report */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold text-slate-900">
              Product Performance Report
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              All-time product sales and profitability
            </p>
          </div>
          <button
            onClick={exportProductReport}
            className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm hover:bg-slate-50"
          >
            <Download size={15} />
            Export
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[950px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <th className="pb-3">Product</th>
                <th className="pb-3">Category</th>
                <th className="pb-3">Units Sold</th>
                <th className="pb-3">Returned</th>
                <th className="pb-3">Net Units</th>
                <th className="pb-3">Revenue</th>
                <th className="pb-3">Cost</th>
                <th className="pb-3">Gross Profit</th>
              </tr>
            </thead>
            <tbody>
              {products.map((item) => (
                <tr
                  key={item.product_id}
                  className="border-b border-slate-100"
                >
                  <td className="py-4 font-medium text-slate-800">
                    {item.product_name}
                  </td>
                  <td className="py-4 text-slate-500">
                    {item.category_name || "Uncategorized"}
                  </td>
                  <td className="py-4">{formatNumber(item.units_sold)}</td>
                  <td className="py-4 text-red-600">
                    {formatNumber(item.returned_units)}
                  </td>
                  <td className="py-4">
                    {formatNumber(item.net_units_sold ?? item.units_sold)}
                  </td>
                  <td className="py-4">{currency(item.revenue)}</td>
                  <td className="py-4">{currency(item.total_cost)}</td>
                  <td className="py-4 font-semibold text-emerald-700">
                    {currency(item.gross_profit)}
                  </td>
                </tr>
              ))}

              {products.length === 0 && (
                <tr>
                  <td colSpan="8" className="py-10 text-center text-slate-400">
                    No product performance records found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
