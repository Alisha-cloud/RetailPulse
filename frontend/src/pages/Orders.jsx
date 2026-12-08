
import { useEffect, useMemo, useState } from "react";

import {
  Search,
  RefreshCw,
  ShoppingBag,
  Clock3,
  CheckCircle2,
  XCircle,
  Eye
} from "lucide-react";

import {
  getOrders,
  getOrderById,
  cancelOrder
} from "../services/api";


const currency = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0
  }).format(Number(value || 0));


const formatDate = (value) => {
  if (!value) return "—";

  return new Date(value).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
};


const statusStyles = {
  PENDING: "bg-amber-50 text-amber-700",
  CONFIRMED: "bg-blue-50 text-blue-700",
  PROCESSING: "bg-indigo-50 text-indigo-700",
  SHIPPED: "bg-purple-50 text-purple-700",
  DELIVERED: "bg-emerald-50 text-emerald-700",
  CANCELLED: "bg-red-50 text-red-700"
};


function Orders() {
  const [orders, setOrders] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [selectedOrder, setSelectedOrder] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");

  const [cancelLoading, setCancelLoading] = useState(false);
  const [cancelError, setCancelError] = useState("");
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);


  // Fetch all orders
  async function loadOrders() {
    setLoading(true);
    setError("");

    try {
      const response = await getOrders();
      setOrders(response.data);
    } catch (err) {
      console.error("Orders loading error:", err);

      setError(
        err.response?.data?.detail ||
        "Unable to load orders. Check your backend connection."
      );
    } finally {
      setLoading(false);
    }
  }


  // Fetch complete order details
  async function handleViewOrder(orderId) {
    setSelectedOrder(null);
    setDetailError("");
    setCancelError("");
    setDetailLoading(true);

    try {
      const response = await getOrderById(orderId);
      setSelectedOrder(response.data);
    } catch (err) {
      console.error("Order details error:", err);

      setDetailError(
        err.response?.data?.detail ||
        "Unable to load order details."
      );
    } finally {
      setDetailLoading(false);
    }
  }


  // Close order details
  function closeOrderDetails() {
    if (cancelLoading) return;

    setSelectedOrder(null);
    setDetailError("");
    setCancelError("");
    setShowCancelConfirm(false);
  }


  // Cancel order
  async function handleCancelOrder() {
    if (!order?.id || cancelLoading) return;

    setCancelLoading(true);
    setCancelError("");

    try {
      await cancelOrder(order.id);

      setShowCancelConfirm(false);
      setSelectedOrder(null);

      await loadOrders();

    } catch (err) {
      console.error("Order cancellation error:", err);

      setCancelError(
        err.response?.data?.detail ||
        "Unable to cancel this order."
      );
    } finally {
      setCancelLoading(false);
    }
  }


  useEffect(() => {
    loadOrders();
  }, []);


  // Search and status filtering
  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      const searchValue = search.toLowerCase();

      const matchesSearch =
        order.order_number?.toLowerCase().includes(searchValue) ||
        order.customer_name?.toLowerCase().includes(searchValue);

      const matchesStatus =
        statusFilter === "ALL" ||
        order.order_status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [orders, search, statusFilter]);


  // Summary calculations
  const pendingCount = orders.filter(
    (order) => order.order_status === "PENDING"
  ).length;

  const deliveredCount = orders.filter(
    (order) => order.order_status === "DELIVERED"
  ).length;

  const cancelledCount = orders.filter(
    (order) => order.order_status === "CANCELLED"
  ).length;


  // Order details calculations
  const order = selectedOrder?.order;
  const items = selectedOrder?.items || [];

  const subtotal = items.reduce(
    (sum, item) =>
      sum + Number(item.quantity) * Number(item.unit_price),
    0
  );

  const totalDiscount = items.reduce(
    (sum, item) =>
      sum + Number(item.discount_amount || 0),
    0
  );

  const totalAmount = subtotal - totalDiscount;


  return (
    <div className="space-y-7">

      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm text-slate-500">
            Manage and monitor customer orders
          </p>

          <h1 className="mt-1 text-2xl font-bold text-slate-900">
            Orders Management
          </h1>
        </div>

        <button
          onClick={loadOrders}
          disabled={loading}
          className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw
            size={16}
            className={loading ? "animate-spin" : ""}
          />
          Refresh Orders
        </button>
      </div>


      {/* Summary Cards */}
      <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">

        <SummaryCard
          title="Total Orders"
          value={orders.length}
          icon={ShoppingBag}
        />

        <SummaryCard
          title="Pending Orders"
          value={pendingCount}
          icon={Clock3}
        />

        <SummaryCard
          title="Delivered Orders"
          value={deliveredCount}
          icon={CheckCircle2}
        />

        <SummaryCard
          title="Cancelled Orders"
          value={cancelledCount}
          icon={XCircle}
        />

      </section>


      {/* Orders Table */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">

        <div className="mb-5 flex flex-wrap items-center justify-between gap-4">

          <div>
            <h2 className="font-semibold text-slate-900">
              All Orders
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              {filteredOrders.length} orders found
            </p>
          </div>


          {/* Search and Filter */}
          <div className="flex flex-wrap gap-3">

            <div className="relative">
              <Search
                size={17}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />

              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search orders or customers"
                className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-emerald-600 sm:w-64"
              />
            </div>


            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-600"
            >
              <option value="ALL">All Statuses</option>
              <option value="PENDING">Pending</option>
              <option value="CONFIRMED">Confirmed</option>
              <option value="PROCESSING">Processing</option>
              <option value="SHIPPED">Shipped</option>
              <option value="DELIVERED">Delivered</option>
              <option value="CANCELLED">Cancelled</option>
            </select>

          </div>
        </div>


        {error && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}


        {loading ? (
          <div className="flex h-48 items-center justify-center text-slate-500">
            <RefreshCw className="mr-3 animate-spin" size={20} />
            Loading orders...
          </div>
        ) : (
          <div className="overflow-x-auto">

            <table className="w-full min-w-[850px] text-left text-sm">

              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                  <th className="pb-3">Order Number</th>
                  <th className="pb-3">Customer</th>
                  <th className="pb-3">Order Date</th>
                  <th className="pb-3">Amount</th>
                  <th className="pb-3">Status</th>
                  <th className="pb-3 text-right">Action</th>
                </tr>
              </thead>


              <tbody>
                {filteredOrders.map((order) => (
                  <tr
                    key={order.id}
                    className="border-b border-slate-100 hover:bg-slate-50"
                  >

                    <td className="py-4 font-semibold text-slate-800">
                      {order.order_number}
                    </td>

                    <td className="py-4 text-slate-600">
                      {order.customer_name || "Unknown"}
                    </td>

                    <td className="py-4 text-slate-600">
                      {formatDate(order.order_date)}
                    </td>

                    <td className="py-4 font-medium text-slate-800">
                      {currency(order.total_amount)}
                    </td>

                    <td className="py-4">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${
                          statusStyles[order.order_status] ||
                          "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {order.order_status}
                      </span>
                    </td>

                    <td className="py-4 text-right">
                      <button
                        onClick={() => handleViewOrder(order.id)}
                        className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
                      >
                        <Eye size={15} />
                        View
                      </button>
                    </td>

                  </tr>
                ))}


                {filteredOrders.length === 0 && (
                  <tr>
                    <td
                      colSpan="6"
                      className="py-12 text-center text-slate-400"
                    >
                      No orders found.
                    </td>
                  </tr>
                )}

              </tbody>

            </table>
          </div>
        )}

      </section>


      {/* Order Details Modal */}
      {(detailLoading || detailError || selectedOrder) && (

        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">

          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-xl bg-white p-6 shadow-xl">

            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">

              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  Order Details
                </h2>

                {order && (
                  <p className="mt-1 text-sm text-slate-500">
                    {order.order_number}
                  </p>
                )}
              </div>

              <button
                onClick={closeOrderDetails}
                disabled={cancelLoading}
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-600 hover:bg-slate-50 disabled:opacity-50"
              >
                Close
              </button>

            </div>


            {/* Loading */}
            {detailLoading && (
              <div className="py-12 text-center text-slate-500">
                <RefreshCw
                  className="mx-auto mb-3 animate-spin"
                  size={22}
                />
                Loading order details...
              </div>
            )}


            {/* Error */}
            {detailError && (
              <div className="mt-5 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                {detailError}
              </div>
            )}


            {/* Order Information */}
            {order && !detailLoading && (

              <div className="mt-6 space-y-6">

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

                  <InfoCard
                    label="Customer"
                    value={order.customer_name}
                    description={`Customer ID: ${order.customer_id}`}
                  />

                  <InfoCard
                    label="Order Status"
                    value={order.order_status}
                    status={order.order_status}
                  />

                  <InfoCard
                    label="Order Date"
                    value={formatDate(order.order_date)}
                  />

                  <InfoCard
                    label="Shipping Address"
                    value={`${order.shipping_city || "—"}, ${order.shipping_state || "—"}`}
                  />

                </div>


                {/* Products */}
                <div>
                  <h3 className="mb-3 font-semibold text-slate-900">
                    Ordered Products
                  </h3>

                  <div className="overflow-x-auto rounded-lg border border-slate-200">

                    <table className="w-full min-w-[600px] text-left text-sm">

                      <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                        <tr>
                          <th className="p-3">Product</th>
                          <th className="p-3">SKU</th>
                          <th className="p-3">Quantity</th>
                          <th className="p-3">Unit Price</th>
                          <th className="p-3">Discount</th>
                          <th className="p-3">Total</th>
                        </tr>
                      </thead>


                      <tbody>
                        {items.map((item) => (
                          <tr
                            key={item.id}
                            className="border-t border-slate-100"
                          >

                            <td className="p-3 font-medium text-slate-800">
                              {item.product_name}
                            </td>

                            <td className="p-3 text-slate-500">
                              {item.sku}
                            </td>

                            <td className="p-3">
                              {item.quantity}
                            </td>

                            <td className="p-3">
                              {currency(item.unit_price)}
                            </td>

                            <td className="p-3">
                              {currency(item.discount_amount)}
                            </td>

                            <td className="p-3 font-medium">
                              {currency(
                                Number(item.quantity) *
                                Number(item.unit_price) -
                                Number(item.discount_amount)
                              )}
                            </td>

                          </tr>
                        ))}


                        {items.length === 0 && (
                          <tr>
                            <td
                              colSpan="6"
                              className="p-6 text-center text-slate-400"
                            >
                              No products found for this order.
                            </td>
                          </tr>
                        )}

                      </tbody>

                    </table>
                  </div>
                </div>


                {/* Order Summary */}
                <div className="ml-auto max-w-sm space-y-3 rounded-lg bg-slate-50 p-4">

                  <div className="flex justify-between text-sm">
                    <span className="text-slate-500">
                      Subtotal
                    </span>
                    <span>{currency(subtotal)}</span>
                  </div>

                  <div className="flex justify-between text-sm">
                    <span className="text-slate-500">
                      Discount
                    </span>
                    <span className="text-red-600">
                      -{currency(totalDiscount)}
                    </span>
                  </div>

                  <div className="flex justify-between border-t border-slate-200 pt-3 font-bold">
                    <span>Order Total</span>
                    <span className="text-emerald-700">
                      {currency(totalAmount)}
                    </span>
                  </div>

                </div>


                {/* Notes */}
                {order.notes && (
                  <div className="rounded-lg border border-slate-200 p-4">

                    <h3 className="text-sm font-semibold text-slate-800">
                      Order Notes
                    </h3>

                    <p className="mt-2 text-sm text-slate-600">
                      {order.notes}
                    </p>

                  </div>
                )}


                {/* Cancellation Error */}
                {cancelError && (
                  <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                    {cancelError}
                  </div>
                )}


                {/* Cancel Order Button */}
                {order.order_status === "PENDING" && (
                  <div className="flex justify-end border-t border-slate-100 pt-5">

                    <button
                      onClick={() => {
                        setCancelError("");
                        setShowCancelConfirm(true);
                      }}
                      disabled={cancelLoading}
                      className="rounded-lg bg-red-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
                    >
                      Cancel Order
                    </button>

                  </div>
                )}

              </div>
            )}

          </div>
        </div>
      )}


      {/* Cancellation Confirmation Dialog */}
      {showCancelConfirm && (

        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 p-4">

          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">

            <div className="mb-4 flex items-center gap-3">
              <div className="rounded-full bg-red-50 p-3 text-red-600">
                <XCircle size={22} />
              </div>

              <h3 className="text-lg font-bold text-slate-900">
                Cancel this order?
              </h3>
            </div>


            <p className="text-sm text-slate-600">
              Are you sure you want to cancel order{" "}
              <strong>{order?.order_number}</strong>?
            </p>

            <p className="mt-3 text-sm text-red-600">
              If permitted, the ordered quantities will be restored to inventory.
            </p>


            {cancelError && (
              <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {cancelError}
              </div>
            )}


            <div className="mt-6 flex justify-end gap-3">

              <button
                onClick={() => {
                  setShowCancelConfirm(false);
                  setCancelError("");
                }}
                disabled={cancelLoading}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Go Back
              </button>


              <button
                onClick={handleCancelOrder}
                disabled={cancelLoading}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
              >
                {cancelLoading
                  ? "Cancelling..."
                  : "Confirm Cancellation"}
              </button>

            </div>

          </div>
        </div>
      )}

    </div>
  );
}


// Summary Card
function SummaryCard({ title, value, icon: Icon }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">

      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-slate-500">
          {title}
        </p>

        <div className="rounded-lg bg-emerald-50 p-2 text-emerald-700">
          <Icon size={20} />
        </div>
      </div>

      <h3 className="mt-4 text-2xl font-bold text-slate-900">
        {value}
      </h3>

    </div>
  );
}


// Order Information Card
function InfoCard({ label, value, description, status }) {
  return (
    <div className="rounded-lg bg-slate-50 p-4">

      <p className="text-xs text-slate-500">
        {label}
      </p>

      {status ? (
        <span
          className={`mt-2 inline-block rounded-full px-3 py-1 text-xs font-semibold ${
            statusStyles[status] || "bg-slate-100 text-slate-700"
          }`}
        >
          {value}
        </span>
      ) : (
        <p className="mt-1 font-semibold text-slate-900">
          {value || "—"}
        </p>
      )}

      {description && (
        <p className="mt-1 text-xs text-slate-500">
          {description}
        </p>
      )}

    </div>
  );
}


export default Orders;
