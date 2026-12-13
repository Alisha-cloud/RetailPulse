
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  RefreshCw,
  IndianRupee,
  TrendingUp,
  TrendingDown,
  Percent,
  Package,
  AlertCircle,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
} from "recharts";

import {
  getDashboardOverview,
  getProductPerformance,
} from "../services/api";

const COLORS = ["#059669", "#0f766e", "#f59e0b", "#64748b"];

const currency = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value || 0));

const number = (value) =>
  Number(value || 0).toLocaleString("en-IN");

function MetricCard({ title, value, subtitle, icon: Icon, color }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-500">{title}</p>
        <div className={`rounded-lg p-3 ${color}`}>
          <Icon size={21} />
        </div>
      </div>

      <h2 className="mt-5 text-2xl font-bold text-slate-900">
        {value}
      </h2>

      <p className="mt-2 text-xs text-slate-500">{subtitle}</p>
    </div>
  );
}

export default function Profitability() {
  const [overview, setOverview] = useState(null);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const [overviewResponse, productsResponse] = await Promise.all([
        getDashboardOverview(),
        getProductPerformance(),
      ]);

      setOverview(overviewResponse.data);
      setProducts(productsResponse.data);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "Unable to load profitability data. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const chartData = useMemo(
    () =>
      products.map((product) => ({
        name: product.product_name,
        Revenue: Number(product.revenue || 0),
        Cost: Number(product.total_cost || 0),
        Profit: Number(product.gross_profit || 0),
      })),
    [products]
  );

  const costData = useMemo(
    () => [
      {
        name: "Adjusted Cost",
        value: Number(overview?.adjusted_cost || 0),
      },
      {
        name: "Gross Profit",
        value: Number(overview?.gross_profit || 0),
      },
    ],
    [overview]
  );

  if (loading) {
    return (
      <div className="flex min-h-96 items-center justify-center">
        <div className="flex items-center gap-3 text-slate-500">
          <RefreshCw className="animate-spin" size={20} />
          Loading profitability data...
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-red-200 bg-white p-8">
        <div className="flex items-center gap-3 text-red-600">
          <AlertCircle size={22} />
          <p>{error}</p>
        </div>
        <button
          onClick={loadData}
          className="mt-5 rounded-lg bg-emerald-600 px-5 py-2 text-white hover:bg-emerald-700"
        >
          Retry
        </button>
      </div>
    );
  }

  const grossProfit = Number(overview?.gross_profit || 0);
  const margin = Number(overview?.gross_margin_percentage || 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm text-slate-500">
            Understand revenue, costs and business margins
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">
            Profitability Analysis
          </h1>
        </div>

        <button
          onClick={loadData}
          className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-5 py-3 text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw size={17} />
          Refresh
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          title="Net Revenue"
          value={currency(overview?.net_sales)}
          subtitle="After completed returns"
          icon={IndianRupee}
          color="bg-blue-50 text-blue-600"
        />

        <MetricCard
          title="Adjusted Product Cost"
          value={currency(overview?.adjusted_cost)}
          subtitle="After restocked returns"
          icon={Package}
          color="bg-amber-50 text-amber-600"
        />

        <MetricCard
          title="Gross Profit"
          value={currency(grossProfit)}
          subtitle="Return-adjusted gross profit"
          icon={TrendingUp}
          color="bg-emerald-50 text-emerald-600"
        />

        <MetricCard
          title="Gross Profit Margin"
          value={`${margin.toFixed(2)}%`}
          subtitle="Profit as a percentage of net revenue"
          icon={Percent}
          color="bg-purple-50 text-purple-600"
        />
      </div>

      {/* Financial Summary */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">
            Revenue and Cost Breakdown
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Distribution of net revenue
          </p>

          <div className="mt-6 h-72">
            {costData.some((item) => item.value > 0) ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={costData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={100}
                    innerRadius={55}
                    paddingAngle={3}
                  >
                    {costData.map((entry, index) => (
                      <Cell
                        key={entry.name}
                        fill={COLORS[index]}
                      />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value) => currency(value)} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-slate-400">
                No financial data available
              </div>
            )}
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">
            Return Impact
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            How completed returns affect profitability
          </p>

          <div className="mt-7 space-y-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-5">
              <div>
                <p className="text-sm text-slate-500">Returned Sales</p>
                <p className="mt-1 text-xl font-semibold text-red-600">
                  {currency(overview?.returned_sales)}
                </p>
              </div>
              <TrendingDown className="text-red-500" size={25} />
            </div>

            <div className="flex items-center justify-between border-b border-slate-100 pb-5">
              <div>
                <p className="text-sm text-slate-500">Actual Successful Refunds</p>
                <p className="mt-1 text-xl font-semibold text-slate-900">
                  {currency(overview?.actual_refunds)}
                </p>
              </div>
              <IndianRupee className="text-slate-400" size={25} />
            </div>

            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-500">Restocked Product Cost</p>
                <p className="mt-1 text-xl font-semibold text-emerald-600">
                  {currency(overview?.restocked_cost)}
                </p>
              </div>
              <Package className="text-emerald-600" size={25} />
            </div>

            <div className="grid grid-cols-3 gap-3 border-t border-slate-100 pt-5">
              <div>
                <p className="text-xs text-slate-500">Total Returns</p>
                <p className="mt-1 text-lg font-semibold">
                  {number(overview?.total_returns)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Pending</p>
                <p className="mt-1 text-lg font-semibold">
                  {number(overview?.pending_returns)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Completed</p>
                <p className="mt-1 text-lg font-semibold">
                  {number(overview?.completed_returns)}
                </p>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Product Profitability Chart */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900">
          Product-wise Profitability
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Compare revenue, product cost and gross profit
        </p>

        <div className="mt-6 h-80">
          {chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 20, left: 10, bottom: 10 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis
                  tickFormatter={(value) => `₹${value}`}
                  tick={{ fontSize: 12 }}
                />
                <Tooltip formatter={(value) => currency(value)} />
                <Legend />
                <Bar dataKey="Revenue" fill="#0f766e" radius={[5, 5, 0, 0]} />
                <Bar dataKey="Cost" fill="#f59e0b" radius={[5, 5, 0, 0]} />
                <Bar dataKey="Profit" fill="#059669" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-slate-400">
              No product sales data available
            </div>
          )}
        </div>
      </section>

      {/* Product Table */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900">
          Product Profitability Details
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Product-wise financial performance after completed returns
        </p>

        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[850px] text-left">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500">
                <th className="px-3 py-4">PRODUCT</th>
                <th className="px-3 py-4">CATEGORY</th>
                <th className="px-3 py-4">NET UNITS</th>
                <th className="px-3 py-4">NET REVENUE</th>
                <th className="px-3 py-4">ADJUSTED COST</th>
                <th className="px-3 py-4">GROSS PROFIT</th>
                <th className="px-3 py-4">MARGIN</th>
              </tr>
            </thead>

            <tbody>
              {products.map((product) => {
                const revenue = Number(product.revenue || 0);
                const profit = Number(product.gross_profit || 0);
                const productMargin =
                  revenue > 0 ? (profit / revenue) * 100 : 0;

                return (
                  <tr
                    key={product.product_id}
                    className="border-b border-slate-100 text-sm"
                  >
                    <td className="px-3 py-5 font-medium text-slate-900">
                      {product.product_name}
                    </td>
                    <td className="px-3 py-5 text-slate-500">
                      {product.category_name}
                    </td>
                    <td className="px-3 py-5">
                      {number(product.net_units_sold)}
                    </td>
                    <td className="px-3 py-5">
                      {currency(revenue)}
                    </td>
                    <td className="px-3 py-5">
                      {currency(product.total_cost)}
                    </td>
                    <td className={`px-3 py-5 font-semibold ${profit >= 0 ? "text-emerald-600" : "text-red-600"}`}>
                      {currency(profit)}
                    </td>
                    <td className="px-3 py-5">
                      <span className={`rounded-full px-3 py-1 text-xs font-medium ${productMargin >= 0 ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>
                        {productMargin.toFixed(2)}%
                      </span>
                    </td>
                  </tr>
                );
              })}

              {products.length === 0 && (
                <tr>
                  <td colSpan="7" className="py-10 text-center text-slate-400">
                    No product profitability records found.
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
