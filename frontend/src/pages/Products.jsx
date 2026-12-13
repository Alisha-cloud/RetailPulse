
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Package,
  Search,
  RefreshCw,
  Plus,
  X,
  Eye,
  Boxes,
  AlertTriangle,
  PackageX,
  IndianRupee,
  Tag,
} from "lucide-react";

import {
  getProducts,
  getCategories,
  createProduct,
  createCategory,
  getProductById,
} from "../services/api";

const currency = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value || 0));

const emptyProduct = {
  category_id: "",
  sku: "",
  name: "",
  description: "",
  selling_price: "",
  unit_cost: "",
  reorder_level: "10",
  initial_stock: "0",
};

function SummaryCard({ title, value, icon: Icon, color }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-500">{title}</p>
        <div className={`rounded-lg p-2 ${color}`}>
          <Icon size={20} />
        </div>
      </div>
      <h2 className="mt-4 text-2xl font-bold text-slate-900">
        {Number(value || 0).toLocaleString("en-IN")}
      </h2>
    </div>
  );
}

export default function Products() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [modal, setModal] = useState("");
  const [form, setForm] = useState(emptyProduct);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [formError, setFormError] = useState("");

  const [categoryForm, setCategoryForm] = useState({
    name: "",
    description: "",
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [productsRes, categoriesRes] = await Promise.all([
        getProducts(),
        getCategories(),
      ]);

      setProducts(Array.isArray(productsRes.data) ? productsRes.data : []);
      setCategories(Array.isArray(categoriesRes.data) ? categoriesRes.data : []);
    } catch (err) {
      console.error("Product loading error:", err);
      setError(
        err.response?.data?.detail || "Unable to load product catalogue."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase();

    return products.filter((product) => {
      const matchesSearch =
        !query ||
        [
          product.name,
          product.sku,
          product.category_name,
          product.description,
        ].some((value) =>
          String(value || "").toLowerCase().includes(query)
        );

      const matchesCategory =
        !categoryFilter ||
        String(product.category_id || "") === categoryFilter;

      return matchesSearch && matchesCategory;
    });
  }, [products, search, categoryFilter]);

  const activeProducts = products.filter(
    (product) => product.is_active
  ).length;

  const totalStock = products.reduce(
    (total, product) => total + Number(product.stock || 0),
    0
  );

  const lowStock = products.filter(
    (product) =>
      product.is_active &&
      Number(product.stock || 0) > 0 &&
      Number(product.stock || 0) <= Number(product.reorder_level ?? 10)
  ).length;

  const outOfStock = products.filter(
    (product) =>
      product.is_active && Number(product.stock || 0) === 0
  ).length;

  function openProductModal() {
    setForm(emptyProduct);
    setFormError("");
    setMessage("");
    setModal("create");
  }

  async function handleCreateProduct(event) {
    event.preventDefault();
    setFormError("");
    setSaving(true);

    const payload = {
      category_id: form.category_id ? Number(form.category_id) : null,
      sku: form.sku.trim(),
      name: form.name.trim(),
      description: form.description.trim() || null,
      selling_price: Number(form.selling_price),
      unit_cost: Number(form.unit_cost),
      reorder_level: Number(form.reorder_level),
      initial_stock: Number(form.initial_stock),
    };

    if (
      !payload.sku ||
      !payload.name ||
      !Number.isFinite(payload.selling_price) ||
      !Number.isFinite(payload.unit_cost) ||
      payload.selling_price < 0 ||
      payload.unit_cost < 0 ||
      !Number.isInteger(payload.reorder_level) ||
      payload.reorder_level < 0 ||
      !Number.isInteger(payload.initial_stock) ||
      payload.initial_stock < 0
    ) {
      setFormError("Please enter valid product information.");
      setSaving(false);
      return;
    }

    try {
      await createProduct(payload);
      setModal("");
      setForm(emptyProduct);
      setMessage("Product created successfully.");
      await loadData();
    } catch (err) {
      setFormError(
        err.response?.data?.detail || "Unable to create product."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateCategory(event) {
    event.preventDefault();
    setFormError("");
    setSaving(true);

    try {
      await createCategory({
        name: categoryForm.name.trim(),
        description: categoryForm.description.trim() || null,
      });

      setCategoryForm({ name: "", description: "" });
      await loadData();
      setMessage("Category created successfully.");
      setModal("");
    } catch (err) {
      setFormError(
        err.response?.data?.detail || "Unable to create category."
      );
    } finally {
      setSaving(false);
    }
  }

  async function openProductDetails(productId) {
    setError("");

    try {
      const response = await getProductById(productId);
      setSelectedProduct(response.data);
      setModal("details");
    } catch (err) {
      setError(
        err.response?.data?.detail || "Unable to load product details."
      );
    }
  }

  return (
    <div className="space-y-7">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm text-slate-500">
            Manage products, pricing, categories and availability
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">
            Product Catalogue
          </h1>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={loadData}
            disabled={loading}
            className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>

          <button
            onClick={() => {
              setFormError("");
              setModal("category");
            }}
            className="flex items-center gap-2 rounded-lg border border-emerald-600 px-4 py-2.5 text-sm font-medium text-emerald-700 hover:bg-emerald-50"
          >
            <Tag size={16} />
            Add Category
          </button>

          <button
            onClick={openProductModal}
            className="flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-700"
          >
            <Plus size={17} />
            Add Product
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {message && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
          {message}
        </div>
      )}

      {/* Summary */}
      <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          title="Total Products"
          value={products.length}
          icon={Package}
          color="bg-blue-50 text-blue-700"
        />
        <SummaryCard
          title="Active Products"
          value={activeProducts}
          icon={Boxes}
          color="bg-emerald-50 text-emerald-700"
        />
        <SummaryCard
          title="Low Stock Products"
          value={lowStock}
          icon={AlertTriangle}
          color="bg-amber-50 text-amber-700"
        />
        <SummaryCard
          title="Out of Stock"
          value={outOfStock}
          icon={PackageX}
          color="bg-red-50 text-red-700"
        />
      </section>

      {/* Product table */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="mb-5">
          <h2 className="font-semibold text-slate-900">Product Directory</h2>
          <p className="mt-1 text-sm text-slate-500">
            View and manage your product catalogue
          </p>
        </div>

        <div className="mb-5 flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search product, SKU or category..."
              className="w-full rounded-lg border border-slate-200 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-emerald-600"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-emerald-600"
          >
            <option value="">All Categories</option>
            {categories.map((category) => (
              <option key={category.id} value={String(category.id)}>
                {category.name}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="flex h-40 items-center justify-center text-slate-500">
            <RefreshCw size={18} className="mr-2 animate-spin" />
            Loading products...
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[950px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="pb-3">Product</th>
                  <th className="pb-3">SKU</th>
                  <th className="pb-3">Category</th>
                  <th className="pb-3">Selling Price</th>
                  <th className="pb-3">Unit Cost</th>
                  <th className="pb-3">Stock</th>
                  <th className="pb-3">Status</th>
                  <th className="pb-3">Action</th>
                </tr>
              </thead>

              <tbody>
                {filteredProducts.map((product) => {
                  const stock = Number(product.stock || 0);
                  const reorderLevel = Number(product.reorder_level ?? 10);

                  const status = !product.is_active
                    ? "Inactive"
                    : stock === 0
                      ? "Out of stock"
                      : stock <= reorderLevel
                        ? "Low stock"
                        : "In stock";

                  const statusColor = !product.is_active
                    ? "bg-slate-100 text-slate-600"
                    : stock === 0
                      ? "bg-red-50 text-red-700"
                      : stock <= reorderLevel
                        ? "bg-amber-50 text-amber-700"
                        : "bg-emerald-50 text-emerald-700";

                  return (
                    <tr
                      key={product.id}
                      className="border-b border-slate-100 hover:bg-slate-50"
                    >
                      <td className="py-4">
                        <p className="font-medium text-slate-800">
                          {product.name}
                        </p>
                        <p className="mt-1 max-w-xs truncate text-xs text-slate-400">
                          {product.description || "No description"}
                        </p>
                      </td>

                      <td className="py-4 text-slate-500">{product.sku}</td>
                      <td className="py-4 text-slate-500">
                        {product.category_name || "Uncategorized"}
                      </td>
                      <td className="py-4 font-medium text-slate-800">
                        {currency(product.selling_price)}
                      </td>
                      <td className="py-4 text-slate-600">
                        {currency(product.unit_cost)}
                      </td>
                      <td className="py-4 font-semibold text-slate-800">
                        {stock}
                      </td>
                      <td className="py-4">
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-medium ${statusColor}`}
                        >
                          {status}
                        </span>
                      </td>
                      <td className="py-4">
                        <button
                          onClick={() => openProductDetails(product.id)}
                          title="View product details"
                          className="rounded-lg bg-blue-50 p-2 text-blue-700 hover:bg-blue-100"
                        >
                          <Eye size={17} />
                        </button>
                      </td>
                    </tr>
                  );
                })}

                {filteredProducts.length === 0 && (
                  <tr>
                    <td colSpan="8" className="py-10 text-center text-slate-400">
                      No products found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Create product modal */}
      {modal === "create" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Add New Product
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Enter product and inventory information
                </p>
              </div>
              <button
                onClick={() => setModal("")}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                <X size={19} />
              </button>
            </div>

            <form onSubmit={handleCreateProduct} className="space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Product Name *
                </label>
                <input
                  required
                  minLength={2}
                  maxLength={200}
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2.5 outline-none focus:border-emerald-600"
                  placeholder="Enter product name"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    SKU *
                  </label>
                  <input
                    required
                    minLength={2}
                    maxLength={50}
                    value={form.sku}
                    onChange={(e) => setForm({ ...form, sku: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2.5 outline-none focus:border-emerald-600"
                    placeholder="e.g. ELEC-002"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Category
                  </label>
                  <select
                    value={form.category_id}
                    onChange={(e) =>
                      setForm({ ...form, category_id: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-200 px-3 py-2.5 outline-none focus:border-emerald-600"
                  >
                    <option value="">Uncategorized</option>
                    {categories.map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Description
                </label>
                <textarea
                  rows="2"
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-2.5 outline-none focus:border-emerald-600"
                  placeholder="Product description"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Selling Price (₹) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={form.selling_price}
                    onChange={(e) =>
                      setForm({ ...form, selling_price: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-200 px-3 py-2.5 outline-none focus:border-emerald-600"
                    placeholder="2500"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Unit Cost (₹) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={form.unit_cost}
                    onChange={(e) =>
                      setForm({ ...form, unit_cost: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-200 px-3 py-2.5 outline-none focus:border-emerald-600"
                    placeholder="1500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Initial Stock
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={form.initial_stock}
                    onChange={(e) =>
                      setForm({ ...form, initial_stock: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-200 px-3 py-2.5 outline-none focus:border-emerald-600"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Reorder Level
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={form.reorder_level}
                    onChange={(e) =>
                      setForm({ ...form, reorder_level: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-200 px-3 py-2.5 outline-none focus:border-emerald-600"
                  />
                </div>
              </div>

              {formError && (
                <p className="text-sm text-red-600">{formError}</p>
              )}

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModal("")}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Create Product"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create category modal */}
      {modal === "category" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                Add Category
              </h2>
              <button
                onClick={() => setModal("")}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                <X size={19} />
              </button>
            </div>

            <form onSubmit={handleCreateCategory} className="space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Category Name *
                </label>
                <input
                  required
                  minLength={2}
                  maxLength={100}
                  value={categoryForm.name}
                  onChange={(e) =>
                    setCategoryForm({ ...categoryForm, name: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-2.5 outline-none focus:border-emerald-600"
                  placeholder="Enter category name"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Description
                </label>
                <textarea
                  rows="3"
                  value={categoryForm.description}
                  onChange={(e) =>
                    setCategoryForm({
                      ...categoryForm,
                      description: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-2.5 outline-none focus:border-emerald-600"
                  placeholder="Category description"
                />
              </div>

              {formError && (
                <p className="text-sm text-red-600">{formError}</p>
              )}

              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setModal("")}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Create Category"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Product details modal */}
      {modal === "details" && selectedProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Product Details
                </h2>
                <p className="text-sm text-slate-500">
                  SKU: {selectedProduct.sku}
                </p>
              </div>
              <button
                onClick={() => setModal("")}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                <X size={19} />
              </button>
            </div>

            <div className="space-y-4">
              <div className="rounded-lg bg-emerald-50 p-4">
                <p className="font-semibold text-slate-900">
                  {selectedProduct.name}
                </p>
                <p className="mt-1 text-sm text-slate-600">
                  {selectedProduct.description || "No description available"}
                </p>
              </div>

              {[
                ["Category", selectedProduct.category_name],
                ["Selling Price", currency(selectedProduct.selling_price)],
                ["Unit Cost", currency(selectedProduct.unit_cost)],
                ["Available Stock", selectedProduct.stock],
                ["Reorder Level", selectedProduct.reorder_level],
                ["Active", selectedProduct.is_active ? "Yes" : "No"],
                [
                  "Created On",
                  selectedProduct.created_at
                    ? new Date(selectedProduct.created_at).toLocaleDateString("en-IN")
                    : null,
                ],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="flex justify-between gap-4 border-b border-slate-100 pb-3 text-sm"
                >
                  <span className="text-slate-500">{label}</span>
                  <span className="text-right font-medium text-slate-800">
                    {value ?? "—"}
                  </span>
                </div>
              ))}
            </div>

            <button
              onClick={() => setModal("")}
              className="mt-6 w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
