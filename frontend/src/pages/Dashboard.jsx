
import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  IndianRupee,
  ShoppingBag,
  TrendingUp,
  RefreshCw,
  AlertCircle,
  RotateCcw,
  Clock,
  PackageCheck,
  Wallet,
} from "lucide-react";

import {
  ResponsiveContainer,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  AreaChart,
  Area,
} from "recharts";

import {
  getDashboardOverview,
  getDailySales,
  getProductPerformance,
} from "../services/api";

const currency = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(value || 0));

function MetricCard({ title, value, icon: Icon, description }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-slate-500">{title}</p>
        <div className="rounded-lg bg-emerald-50 p-2 text-emerald-700">
          <Icon size={20} />
        </div>
      </div>

      <h3 className="mt-4 text-2xl font-bold tracking-tight text-slate-900">
        {value}
      </h3>

      <p className="mt-2 text-xs text-slate-500">{description}</p>
    </div>
  );
}

export default function Dashboard() {
  const [overview, setOverview] = useState(null);
  const [sales, setSales] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [
        overviewResponse,
        salesResponse,
        productResponse,
      ] = await Promise.all([
        getDashboardOverview(),
        getDailySales(),
        getProductPerformance(),
      ]);

      setOverview(overviewResponse.data);
      setSales(salesResponse.data);
      setProducts(productResponse.data);
    } catch (err) {
      console.error("Dashboard loading error:", err);

      setError(
        err.response?.data?.detail ||
          "Unable to load dashboard data. Check your backend connection."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (loading) {
    return (
      <div className="flex min-h-80 items-center justify-center text-slate-500">
        <RefreshCw className="mr-3 animate-spin" size={20} />
        Loading business analytics...
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-red-200 bg-white p-6">
        <div className="flex items-center gap-2 font-semibold text-red-700">
          <AlertCircle size={20} />
          Dashboard unavailable
        </div>

        <p className="mt-2 text-sm text-slate-600">{error}</p>

        <button
          onClick={loadDashboard}
          className="mt-4 rounded-lg bg-slate-900 px-4 py-2 text-sm text-white"
        >
          Retry
        </button>
      </div>
    );
  }

  const chartData = sales.map((item) => ({
    ...item,
    sales_date: new Date(item.sales_date).toLocaleDateString(
      "en-IN",
      { day: "2-digit", month: "short" }
    ),
    revenue: Number(item.revenue || 0),
  }));

  const metrics = [
    {
      title: "Total Orders",
      value: Number(overview.total_orders).toLocaleString("en-IN"),
      icon: ShoppingBag,
      description: "Non-cancelled orders",
    },
    {
      title: "Net Sales",
      value: currency(overview.net_sales),
      icon: IndianRupee,
      description: "Sales after completed returns",
    },
    {
      title: "Gross Profit",
      value: currency(overview.gross_profit),
      icon: TrendingUp,
      description: "Profit adjusted for returns",
    },
    {
      title: "Gross Margin",
      value: `${Number(
        overview.gross_margin_percentage
      ).toFixed(2)}%`,
      icon: Activity,
      description: "Adjusted gross profit margin",
    },
    {
      title: "Total Returns",
      value: Number(overview.total_returns || 0).toLocaleString("en-IN"),
      icon: RotateCcw,
      description: "All customer return requests",
    },
    {
      title: "Pending Returns",
      value: Number(overview.pending_returns || 0).toLocaleString("en-IN"),
      icon: Clock,
      description: "Awaiting approval or completion",
    },
    {
      title: "Completed Returns",
      value: Number(overview.completed_returns || 0).toLocaleString("en-IN"),
      icon: PackageCheck,
      description: "Successfully completed returns",
    },
    {
      title: "Actual Refunds",
      value: currency(overview.actual_refunds),
      icon: Wallet,
      description: "Successfully processed refunds",
    },
  ];

  return (
    <div className="space-y-7">

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm text-slate-500">
            Monitor your retail performance
          </p>

          <h1 className="mt-1 text-2xl font-bold text-slate-900">
            Business Overview
          </h1>
        </div>

        <button
          onClick={loadDashboard}
          className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw size={16} />
          Refresh data
        </button>
      </div>

      {/* Performance metrics */}
      <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((metric) => (
          <MetricCard key={metric.title} {...metric} />
        ))}
      </section>

      {/* Sales chart and financial summary */}
      <section className="grid grid-cols-1 gap-5 xl:grid-cols-3">

        {/* Daily sales chart */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 xl:col-span-2">
          <div className="mb-6">
            <h2 className="font-semibold text-slate-900">
              Daily Sales Performance
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Revenue adjusted for completed returns
            </p>
          </div>

          <div className="h-72">
            {chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient
                      id="salesGradient"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="0%"
                        stopColor="#059669"
                        stopOpacity={0.25}
                      />
                      <stop
                        offset="100%"
                        stopColor="#059669"
                        stopOpacity={0}
                      />
                    </linearGradient>
                  </defs>

                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                  />

                  <XAxis
                    dataKey="sales_date"
                    tick={{ fontSize: 12 }}
                  />

                  <YAxis
                    tickFormatter={(value) => `₹${value}`}
                    tick={{ fontSize: 11 }}
                  />

                  <Tooltip
                    formatter={(value) => currency(value)}
                  />

                  <Area
                    type="monotone"
                    dataKey="revenue"
                    name="Net Revenue"
                    stroke="#059669"
                    strokeWidth={2.5}
                    fill="url(#salesGradient)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-slate-400">
                No sales data available yet.
              </div>
            )}
          </div>
        </div>

        {/* Financial summary */}
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="font-semibold text-slate-900">
            Financial Summary
          </h2>

          <div className="mt-6 space-y-5">
            <div>
              <p className="text-sm text-slate-500">
                Original Sales
              </p>

              <p className="mt-1 text-xl font-semibold text-slate-900">
                {currency(overview.net_sales_before_returns)}
              </p>
            </div>

            <div className="border-t border-slate-100 pt-4">
              <p className="text-sm text-slate-500">
                Returned Sales
              </p>

              <p className="mt-1 text-xl font-semibold text-red-600">
                - {currency(overview.returned_sales)}
              </p>
            </div>

            <div className="border-t border-slate-100 pt-4">
              <p className="text-sm text-slate-500">
                Net Sales
              </p>

              <p className="mt-1 text-xl font-semibold text-slate-900">
                {currency(overview.net_sales)}
              </p>
            </div>

            <div className="border-t border-slate-100 pt-4">
              <p className="text-sm text-slate-500">
                Adjusted Product Costs
              </p>

              <p className="mt-1 text-xl font-semibold text-slate-900">
                {currency(overview.adjusted_cost)}
              </p>
            </div>

            <div className="border-t border-slate-100 pt-4">
              <p className="text-sm text-slate-500">
                Average Order Value
              </p>

              <p className="mt-1 text-xl font-semibold text-slate-900">
                {currency(overview.average_order_value)}
              </p>
            </div>

            <div className="border-t border-slate-100 pt-4">
              <p className="text-sm text-slate-500">
                Adjusted Gross Profit
              </p>

              <p className="mt-1 text-xl font-semibold text-emerald-700">
                {currency(overview.gross_profit)}
              </p>
            </div>

            <div className="border-t border-slate-100 pt-4">
              <p className="text-sm text-slate-500">
                Successfully Refunded
              </p>

              <p className="mt-1 text-xl font-semibold text-red-600">
                {currency(overview.actual_refunds)}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Product performance */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="mb-5">
          <h2 className="font-semibold text-slate-900">
            Product Performance
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            Products ranked by adjusted gross profit
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[750px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                <th className="pb-3">Product</th>
                <th className="pb-3">Category</th>
                <th className="pb-3">Units Sold</th>
                <th className="pb-3">Returned</th>
                <th className="pb-3">Net Units</th>
                <th className="pb-3">Revenue</th>
                <th className="pb-3">Gross Profit</th>
              </tr>
            </thead>

            <tbody>
              {products.slice(0, 5).map((product) => (
                <tr
                  key={product.product_id}
                  className="border-b border-slate-100"
                >
                  <td className="py-4 font-medium text-slate-800">
                    {product.product_name}
                  </td>

                  <td className="py-4 text-slate-500">
                    {product.category_name || "Uncategorized"}
                  </td>

                  <td className="py-4 text-slate-600">
                    {product.units_sold}
                  </td>

                  <td className="py-4 text-red-600">
                    {product.returned_units || 0}
                  </td>

                  <td className="py-4 font-medium text-slate-800">
                    {product.net_units_sold ?? product.units_sold}
                  </td>

                  <td className="py-4 text-slate-600">
                    {currency(product.revenue)}
                  </td>

                  <td className="py-4 font-semibold text-emerald-700">
                    {currency(product.gross_profit)}
                  </td>
                </tr>
              ))}

              {products.length === 0 && (
                <tr>
                  <td
                    colSpan="7"
                    className="py-8 text-center text-slate-400"
                  >
                    No product sales recorded yet.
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
