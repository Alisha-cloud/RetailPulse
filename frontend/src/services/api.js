
import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
  timeout: 10000,
  headers: {
    "Content-Type": "application/json",
  },
});

// Dashboard APIs
export const getDashboardOverview = () =>
  api.get("/analytics/overview");

export const getDailySales = (params = {}) =>
  api.get("/analytics/daily-sales", { params });

export const getProductPerformance = () =>
  api.get("/analytics/product-performance");

// Order APIs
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

// Product APIs
export const getProducts = () =>
  api.get("/products/");

// Customer APIs
export const getCustomers = () =>
  api.get("/customers/");

// Returns APIs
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

// Refund APIs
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

export default api;
