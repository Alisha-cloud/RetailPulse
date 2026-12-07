
import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
  timeout: 10000,
  headers: {
    "Content-Type": "application/json",
  },
});

export const getDashboardOverview = () =>
  api.get("/analytics/overview");

export const getDailySales = (params = {}) =>
  api.get("/analytics/daily-sales", { params });

export const getProductPerformance = () =>
  api.get("/analytics/product-performance");

export const getOrders = () =>
  api.get("/orders/");

export const getProducts = () =>
  api.get("/products/");

export const getCustomers = () =>
  api.get("/customers/");

export default api;
