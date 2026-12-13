
import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
  timeout: 10000,
  headers: {
    "Content-Type": "application/json",
  },
});

// -----------------------------
// DASHBOARD APIs
// -----------------------------

export const getDashboardOverview = () =>
  api.get("/analytics/overview");

export const getDailySales = (params = {}) =>
  api.get("/analytics/daily-sales", { params });

export const getProductPerformance = () =>
  api.get("/analytics/product-performance");

// -----------------------------
// ORDER APIs
// -----------------------------

export const getOrders = () =>
  api.get("/orders/");

export const getOrderById = (orderId) =>
  api.get(`/orders/${orderId}`);

export const cancelOrder = (orderId) =>
  api.post(`/orders/${orderId}/cancel`);

export const updateOrderStatus = (orderId, orderStatus) =>
  api.patch(`/orders/${orderId}/status`, {
    order_status: orderStatus,
  });

// -----------------------------
// PRODUCT APIs
// -----------------------------

export const getProducts = () =>
  api.get("/products/");

// -----------------------------
// CUSTOMER APIs
// -----------------------------

export const getCustomers = () =>
  api.get("/customers/");

// -----------------------------
// RETURNS APIs
// -----------------------------

export const getReturns = () =>
  api.get("/returns/");

export const getReturnById = (returnId) =>
  api.get(`/returns/${returnId}`);

export const createReturn = (returnData) =>
  api.post("/returns/", returnData);

export const approveReturn = (returnId) =>
  api.patch(`/returns/${returnId}/approve`);

export const rejectReturn = (returnId, rejectionReason) =>
  api.patch(`/returns/${returnId}/reject`, {
    rejection_reason: rejectionReason,
  });

export const completeReturn = (returnId, items) =>
  api.patch(`/returns/${returnId}/complete`, {
    items,
  });

// -----------------------------
// REFUND APIs
// -----------------------------

export const createRefund = (returnId, refundData) =>
  api.post(`/returns/${returnId}/refunds`, refundData);

export const updateRefundStatus = (
  refundId,
  refundStatus,
  transactionReference = null
) =>
  api.patch(`/returns/refunds/${refundId}/status`, {
    refund_status: refundStatus,
    transaction_reference: transactionReference,
  });

export const getReturnRefunds = (returnId) =>
  api.get(`/returns/${returnId}/refunds`);

// -----------------------------
// INVENTORY APIs
// -----------------------------

export const getInventory = (params = {}) =>
  api.get("/inventory/", { params });

export const getInventorySummary = () =>
  api.get("/inventory/summary");

export const getInventoryMovements = (params = {}) =>
  api.get("/inventory/movements", { params });

export const purchaseStock = (data) =>
  api.post("/inventory/purchase", data);

export const adjustStock = (data) =>
  api.post("/inventory/adjustment", data);

export const recordDamagedStock = (data) =>
  api.post("/inventory/damage", data);

// -----------------------------
// AXIOS INSTANCE
// -----------------------------

export default api;
