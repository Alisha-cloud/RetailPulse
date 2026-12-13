
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  IndianRupee,
  ShoppingBag,
  TrendingUp,
  RefreshCw,
  AlertCircle,
  CalendarDays,
} from "lucide-react";

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
} from "recharts";

import {
  getDailySales,
  getProductPerformance,
} from "../services/api";

const currency = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(value || 0));

const formatDate = (value) =>
  new Date(value).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
  });

function MetricCard({ title, value, description, icon: Icon }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-500">{title}</p>
        <div className="rounded-lg bg-emerald-50 p-2 text-emerald-700">
          <Icon size={20} />
        </div>
      </div>

      <h3 className="mt-4 text-2xl font-bold text-slate-900">
        {value}
      </h3>

      <p className="mt-2 text-xs text-slate-500">
        {description}
      </p>
    </div>
  );
}

export default function Analytics() {
  const [sales, setSales] = useState([]);
  const [products, setProducts] = useState([]);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = {};

      if (startDate) params.start_date = startDate;
      if (endDate) params.end_date = endDate;

      const [salesResponse, productResponse] = await Promise.all([
        getDailySales(params),
        getProductPerformance(),
      ]);

      setSales(salesResponse.data);
      setProducts(productResponse.data);
    } catch (err) {
      console.error("Analytics loading error:", err);

      setError(
        err.response?.data?.detail ||
          "Unable to load analytics. Check your backend connection."
      );
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const summary = useMemo(() => {
    return sales.reduce(
      (totals, item) => ({
        revenue: totals.revenue + Number(item.revenue || 0),
        orders: totals.orders + Number(item.total_orders || 0),
        profit: totals.profit + Number(item.gross_profit || 0),
        cost: totals.cost + Number(item.cost || 0),
      }),
      { revenue: 0, orders: 0, profit: 0, cost: 0 }
    );
  }, [sales]);

  const chartData = useMemo(
    () =>
      sales.map((item) => ({
        ...item,
        dateLabel: formatDate(item.sales_date),
        revenue: Number(item.revenue || 0),
        gross_profit: Number(item.gross_profit || 0),
      })),
    [sales]
  );

  const topProducts = useMemo(
    () =>
      [...products]
        .sort(
          (a, b) =>
            Number(b.gross_profit || 0) -
            Number(a.gross_profit || 0)
        )
        .slice(0, 8)
        .map((product) => ({
          ...product,
          gross_profit: Number(product.gross_profit || 0),
        })),
    [products]
  );

  const metrics = [
    {
      title: "Net Revenue",
      value: currency(summary.revenue),
      description: "After completed returns",
      icon: IndianRupee,
    },
    {
      title: "Total Orders",
      value: summary.orders.toLocaleString("en-IN"),
      description: "Non-cancelled orders",
      icon: ShoppingBag,
    },
    {
      title: "Gross Profit",
      value: currency(summary.profit),
      description: "Adjusted for completed returns",
      icon: TrendingUp,
    },
    {
      title: "Total Product Cost",
      value: currency(summary.cost),
      description: "Adjusted cost of products sold",
      icon: Activity,
    },
  ];

  if (loading) {
    return (
      <div className="flex min-h-80 items-center justify-center text-slate-500">
        <RefreshCw className="mr-3 animate-spin" size={20} />
        Loading sales analytics...
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-red-200 bg-white p-6">
        <div className="flex items-center gap-2 font-semibold text-red-700">
          <AlertCircle size={20} />
          Analytics unavailable
        </div>

        <p className="mt-2 text-sm text-slate-600">{error}</p>

        <button
          onClick={loadAnalytics}
          className="mt-4 rounded-lg bg-slate-900 px-4 py-2 text-sm text-white"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-7">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm text-slate-500">
            Understand sales trends and product performance
          </p>

          <h1 className="mt-1 text-2xl font-bold text-slate-900">
            Sales Analytics
          </h1>
        </div>

        <button
          onClick={loadAnalytics}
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
            className="rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-500"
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
            className="rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-500"
          />
        </div>

        <button
          onClick={() => {
            setStartDate("");
            setEndDate("");
          }}
          className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
        >
          Clear Dates
        </button>

        <div className="flex items-center gap-2 text-xs text-slate-400">
          <CalendarDays size={15} />
          Date filters apply to sales trends and summary metrics.
        </div>
      </section>

      {/* Metrics */}
      <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((metric) => (
          <MetricCard key={metric.title} {...metric} />
        ))}
      </section>

      {/* Daily sales chart */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="mb-6">
          <h2 className="font-semibold text-slate-900">
            Daily Revenue Trend
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Net revenue after completed returns
          </p>
        </div>

        <div className="h-80">
          {chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient
                    id="analyticsRevenueGradient"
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

                <XAxis dataKey="dateLabel" />
                <YAxis tickFormatter={(value) => `₹${value}`} />

                <Tooltip
                  formatter={(value) => currency(value)}
                />

                <Area
                  type="monotone"
                  dataKey="revenue"
                  name="Net Revenue"
                  stroke="#059669"
                  strokeWidth={2.5}
                  fill="url(#analyticsRevenueGradient)"
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-slate-400">
              No sales data available for this date range.
            </div>
          )}
        </div>
      </section>

      {/* Product performance chart */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="mb-6">
          <h2 className="font-semibold text-slate-900">
            Top Performing Products
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Ranked by gross profit (all-time product performance)
          </p>
        </div>

        <div className="h-80">
          {topProducts.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={topProducts}
                margin={{ bottom: 10 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                />

                <XAxis
                  dataKey="product_name"
                  tick={{ fontSize: 11 }}
                  interval={0}
                  angle={-15}
                  textAnchor="end"
                  height={65}
                />

                <YAxis tickFormatter={(value) => `₹${value}`} />

                <Tooltip
                  formatter={(value) => currency(value)}
                />

                <Bar
                  dataKey="gross_profit"
                  name="Gross Profit"
                  fill="#059669"
                  radius={[5, 5, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-slate-400">
              No product sales recorded yet.
            </div>
          )}
        </div>
      </section>

      {/* Product table */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="mb-5">
          <h2 className="font-semibold text-slate-900">
            Product Sales Performance
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Product-wise revenue, returns and profitability
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <th className="pb-3">Product</th>
                <th className="pb-3">Category</th>
                <th className="pb-3">Units Sold</th>
                <th className="pb-3">Returned</th>
                <th className="pb-3">Net Units</th>
                <th className="pb-3">Net Revenue</th>
                <th className="pb-3">Gross Profit</th>
              </tr>
            </thead>

            <tbody>
              {products.map((product) => (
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

                  <td className="py-4">
                    {product.units_sold}
                  </td>

                  <td className="py-4 text-red-600">
                    {product.returned_units || 0}
                  </td>

                  <td className="py-4 font-medium">
                    {product.net_units_sold ?? product.units_sold}
                  </td>

                  <td className="py-4">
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
