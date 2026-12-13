
import { useCallback, useEffect, useState } from "react";
import {
  Package,
  AlertTriangle,
  PackageX,
  Boxes,
  RefreshCw,
  Search,
  Plus,
  Minus,
  History,
  X,
} from "lucide-react";

import {
  getInventory,
  getInventorySummary,
  getInventoryMovements,
  purchaseStock,
  adjustStock,
  recordDamagedStock,
} from "../services/api";

const currency = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(value || 0));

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

export default function Inventory() {
  const [inventory, setInventory] = useState([]);
  const [summary, setSummary] = useState({});
  const [movements, setMovements] = useState([]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [modal, setModal] = useState("");
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [form, setForm] = useState({
    quantity: "",
    new_quantity: "",
    reference_note: "",
  });
  const [saving, setSaving] = useState(false);

  const loadInventory = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [inventoryRes, summaryRes, movementsRes] =
        await Promise.all([
          getInventory({
            search: search || undefined,
            stock_status: filter || undefined,
          }),
          getInventorySummary(),
          getInventoryMovements({ limit: 100 }),
        ]);

      setInventory(inventoryRes.data);
      setSummary(summaryRes.data);
      setMovements(movementsRes.data);
    } catch (err) {
      console.error("Inventory loading error:", err);
      setError(
        err.response?.data?.detail ||
          "Unable to load inventory data."
      );
    } finally {
      setLoading(false);
    }
  }, [search, filter]);

  useEffect(() => {
    loadInventory();
  }, [loadInventory]);

  function openModal(type, product) {
    setSelectedProduct(product);
    setModal(type);
    setForm({
      quantity: "",
      new_quantity: product?.available_quantity ?? "",
      reference_note: "",
    });
    setMessage("");
  }

  async function handleSubmit(event) {
    event.preventDefault();

    const quantity = Number(form.quantity);
    const newQuantity = Number(form.new_quantity);

    if (
      (modal === "purchase" || modal === "damage") &&
      (!Number.isInteger(quantity) || quantity <= 0)
    ) {
      setMessage("Enter a valid positive quantity.");
      return;
    }

    if (
      modal === "adjustment" &&
      (!Number.isInteger(newQuantity) || newQuantity < 0)
    ) {
      setMessage("Enter a valid stock quantity.");
      return;
    }

    const payload = {
      product_id: selectedProduct.product_id,
      reference_note: form.reference_note.trim() || null,
    };

    if (modal === "purchase") payload.quantity = quantity;
    if (modal === "damage") payload.quantity = quantity;
    if (modal === "adjustment") payload.new_quantity = newQuantity;

    setSaving(true);
    setMessage("");

    try {
      if (modal === "purchase") {
        await purchaseStock(payload);
      } else if (modal === "damage") {
        await recordDamagedStock(payload);
      } else {
        await adjustStock(payload);
      }

      setModal("");
      setSelectedProduct(null);
      await loadInventory();
    } catch (err) {
      setMessage(
        err.response?.data?.detail ||
          "Unable to update inventory."
      );
    } finally {
      setSaving(false);
    }
  }

  const movementColor = {
    PURCHASE: "bg-emerald-50 text-emerald-700",
    SALE: "bg-blue-50 text-blue-700",
    RETURN: "bg-green-50 text-green-700",
    ADJUSTMENT: "bg-amber-50 text-amber-700",
    DAMAGE: "bg-red-50 text-red-700",
  };

  return (
    <div className="space-y-7">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm text-slate-500">
            Monitor and manage your product stock
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">
            Inventory Management
          </h1>
        </div>

        <button
          onClick={loadInventory}
          disabled={loading}
          className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Summary */}
      <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          title="Total Products"
          value={summary.total_products}
          icon={Package}
          color="bg-blue-50 text-blue-700"
        />
        <SummaryCard
          title="Total Stock Units"
          value={summary.total_stock_units}
          icon={Boxes}
          color="bg-emerald-50 text-emerald-700"
        />
        <SummaryCard
          title="Low Stock Products"
          value={summary.low_stock}
          icon={AlertTriangle}
          color="bg-amber-50 text-amber-700"
        />
        <SummaryCard
          title="Out of Stock"
          value={summary.out_of_stock}
          icon={PackageX}
          color="bg-red-50 text-red-700"
        />
      </section>

      {/* Inventory table */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold text-slate-900">
              Stock Overview
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Search products and manage available stock
            </p>
          </div>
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
              placeholder="Search product or SKU..."
              className="w-full rounded-lg border border-slate-200 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-emerald-600"
            />
          </div>

          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none"
          >
            <option value="">All stock</option>
            <option value="IN_STOCK">In stock</option>
            <option value="LOW_STOCK">Low stock (1–10)</option>
            <option value="OUT_OF_STOCK">Out of stock</option>
          </select>
        </div>

        {loading ? (
          <div className="flex h-40 items-center justify-center text-slate-500">
            <RefreshCw className="mr-2 animate-spin" size={18} />
            Loading inventory...
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="pb-3">Product</th>
                  <th className="pb-3">SKU</th>
                  <th className="pb-3">Category</th>
                  <th className="pb-3">Price</th>
                  <th className="pb-3">Available Stock</th>
                  <th className="pb-3">Status</th>
                  <th className="pb-3">Actions</th>
                </tr>
              </thead>

              <tbody>
                {inventory.map((product) => {
                  const stock = Number(product.available_quantity || 0);
                  const reorderLevel = Number(product.reorder_level ?? 10);

const status =
  stock === 0
    ? "Out of stock"
    : stock <= reorderLevel
      ? "Low stock"
      : "In stock";

                  return (
                    <tr
                      key={product.product_id}
                      className="border-b border-slate-100"
                    >
                      <td className="py-4 font-medium text-slate-800">
                        {product.product_name}
                      </td>
                      <td className="py-4 text-slate-500">
                        {product.sku}
                      </td>
                      <td className="py-4 text-slate-500">
                        {product.category_name}
                      </td>
                      <td className="py-4 text-slate-600">
                        {currency(product.selling_price)}
                      </td>
                      <td className="py-4 font-semibold text-slate-800">
                        {stock}
                      </td>
                      <td className="py-4">
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                            stock === 0
                              ? "bg-red-50 text-red-700"
                              : stock <= 10
                                ? "bg-amber-50 text-amber-700"
                                : "bg-emerald-50 text-emerald-700"
                          }`}
                        >
                          {status}
                        </span>
                      </td>
                      <td className="py-4">
                        <div className="flex gap-2">
                          <button
                            title="Purchase stock"
                            onClick={() => openModal("purchase", product)}
                            className="rounded-md bg-emerald-50 p-2 text-emerald-700 hover:bg-emerald-100"
                          >
                            <Plus size={16} />
                          </button>
                          <button
                            title="Adjust stock"
                            onClick={() => openModal("adjustment", product)}
                            className="rounded-md bg-amber-50 p-2 text-amber-700 hover:bg-amber-100"
                          >
                            <RefreshCw size={16} />
                          </button>
                          <button
                            title="Record damaged stock"
                            onClick={() => openModal("damage", product)}
                            className="rounded-md bg-red-50 p-2 text-red-700 hover:bg-red-100"
                          >
                            <Minus size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}

                {inventory.length === 0 && (
                  <tr>
                    <td
                      colSpan="7"
                      className="py-10 text-center text-slate-400"
                    >
                      No inventory products found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Stock movement history */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="mb-5 flex items-center gap-2">
          <History size={19} className="text-emerald-700" />
          <div>
            <h2 className="font-semibold text-slate-900">
              Recent Stock Movements
            </h2>
            <p className="text-sm text-slate-500">
              Latest 100 inventory transactions
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[650px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <th className="pb-3">Product</th>
                <th className="pb-3">Movement</th>
                <th className="pb-3">Quantity Change</th>
                <th className="pb-3">Reference</th>
                <th className="pb-3">Date</th>
              </tr>
            </thead>
            <tbody>
              {movements.map((movement) => (
                <tr key={movement.id} className="border-b border-slate-100">
                  <td className="py-4 font-medium text-slate-800">
                    {movement.product_name}
                  </td>
                  <td className="py-4">
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                        movementColor[movement.movement_type] ||
                        "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {movement.movement_type}
                    </span>
                  </td>
                  <td
                    className={`py-4 font-semibold ${
                      movement.quantity_change < 0
                        ? "text-red-600"
                        : "text-emerald-700"
                    }`}
                  >
                    {movement.quantity_change > 0 ? "+" : ""}
                    {movement.quantity_change}
                  </td>
                  <td className="py-4 text-slate-500">
                    {movement.reference_note || "—"}
                  </td>
                  <td className="py-4 text-slate-500">
                    {new Date(movement.created_at).toLocaleString("en-IN")}
                  </td>
                </tr>
              ))}

              {movements.length === 0 && (
                <tr>
                  <td colSpan="5" className="py-8 text-center text-slate-400">
                    No stock movements recorded.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Stock action modal */}
      {modal && selectedProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  {modal === "purchase"
                    ? "Purchase Stock"
                    : modal === "damage"
                      ? "Record Damaged Stock"
                      : "Adjust Inventory"}
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  {selectedProduct.product_name}
                </p>
              </div>

              <button
                onClick={() => setModal("")}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                <X size={19} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Current Stock
                </label>
                <input
                  value={selectedProduct.available_quantity}
                  disabled
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5"
                />
              </div>

              {modal === "adjustment" ? (
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    New Stock Quantity
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={form.new_quantity}
                    onChange={(e) =>
                      setForm({ ...form, new_quantity: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-200 px-3 py-2.5 outline-none focus:border-emerald-600"
                  />
                </div>
              ) : (
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Quantity
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    required
                    value={form.quantity}
                    onChange={(e) =>
                      setForm({ ...form, quantity: e.target.value })
                    }
                    placeholder="Enter quantity"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2.5 outline-none focus:border-emerald-600"
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Reference Note
                </label>
                <textarea
                  value={form.reference_note}
                  onChange={(e) =>
                    setForm({ ...form, reference_note: e.target.value })
                  }
                  rows="3"
                  placeholder="Enter reason or reference..."
                  className="w-full rounded-lg border border-slate-200 px-3 py-2.5 outline-none focus:border-emerald-600"
                />
              </div>

              {message && (
                <p className="text-sm text-red-600">{message}</p>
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
                  className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Confirm"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
