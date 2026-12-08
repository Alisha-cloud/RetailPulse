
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

export default api;
