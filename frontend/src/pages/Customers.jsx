
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Users,
  UserPlus,
  Search,
  RefreshCw,
  Mail,
  Phone,
  MapPin,
  X,
  Eye,
} from "lucide-react";

import {
  getCustomers,
  createCustomer,
  getCustomerById,
} from "../services/api";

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

const emptyForm = {
  name: "",
  email: "",
  phone: "",
  city: "",
  state: "",
};

export default function Customers() {
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [modal, setModal] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [formError, setFormError] = useState("");

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await getCustomers();
      setCustomers(Array.isArray(response.data) ? response.data : []);
    } catch (err) {
      console.error("Customer loading error:", err);
      setError(
        err.response?.data?.detail || "Unable to load customers."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  const filteredCustomers = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return customers;

    return customers.filter((customer) =>
      [
        customer.name,
        customer.email,
        customer.phone,
        customer.city,
        customer.state,
      ].some((value) => String(value || "").toLowerCase().includes(query))
    );
  }, [customers, search]);

  const customersWithEmail = customers.filter(
    (customer) => customer.email
  ).length;

  const citiesCount = new Set(
    customers.map((customer) => customer.city?.trim().toLowerCase()).filter(Boolean)
  ).size;

  function openCreateModal() {
    setForm(emptyForm);
    setFormError("");
    setModal("create");
  }

  async function handleCreateCustomer(event) {
    event.preventDefault();
    setFormError("");
    setSuccess("");

    const payload = {
      name: form.name.trim(),
      email: form.email.trim() || null,
      phone: form.phone.trim() || null,
      city: form.city.trim() || null,
      state: form.state.trim() || null,
    };

    if (payload.name.length < 2) {
      setFormError("Customer name must contain at least 2 characters.");
      return;
    }

    if (payload.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email)) {
      setFormError("Enter a valid email address.");
      return;
    }

    setSaving(true);

    try {
      await createCustomer(payload);
      setModal("");
      setForm(emptyForm);
      setSuccess("Customer created successfully.");
      await loadCustomers();
    } catch (err) {
      setFormError(
        err.response?.data?.detail || "Unable to create customer."
      );
    } finally {
      setSaving(false);
    }
  }

  async function openCustomerDetails(customerId) {
    setError("");

    try {
      const response = await getCustomerById(customerId);
      setSelectedCustomer(response.data);
      setModal("details");
    } catch (err) {
      setError(
        err.response?.data?.detail || "Unable to load customer details."
      );
    }
  }

  return (
    <div className="space-y-7">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm text-slate-500">
            Manage your customer information and contact details
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">
            Customer Management
          </h1>
        </div>

        <div className="flex gap-2">
          <button
            onClick={loadCustomers}
            disabled={loading}
            className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>

          <button
            onClick={openCreateModal}
            className="flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-700"
          >
            <UserPlus size={17} />
            Add Customer
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {success && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
          {success}
        </div>
      )}

      {/* Summary */}
      <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
        <SummaryCard
          title="Total Customers"
          value={customers.length}
          icon={Users}
          color="bg-blue-50 text-blue-700"
        />
        <SummaryCard
          title="Customers With Email"
          value={customersWithEmail}
          icon={Mail}
          color="bg-emerald-50 text-emerald-700"
        />
        <SummaryCard
          title="Cities Represented"
          value={citiesCount}
          icon={MapPin}
          color="bg-amber-50 text-amber-700"
        />
      </section>

      {/* Customer table */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="mb-5">
          <h2 className="font-semibold text-slate-900">Customer Directory</h2>
          <p className="mt-1 text-sm text-slate-500">
            Search and manage registered customers
          </p>
        </div>

        <div className="relative mb-5">
          <Search
            size={17}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by name, email, phone, city or state..."
            className="w-full rounded-lg border border-slate-200 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-emerald-600"
          />
        </div>

        {loading ? (
          <div className="flex h-40 items-center justify-center text-slate-500">
            <RefreshCw size={18} className="mr-2 animate-spin" />
            Loading customers...
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="pb-3">Customer</th>
                  <th className="pb-3">Contact</th>
                  <th className="pb-3">Location</th>
                  <th className="pb-3">Registered On</th>
                  <th className="pb-3">Action</th>
                </tr>
              </thead>

              <tbody>
                {filteredCustomers.map((customer) => (
                  <tr
                    key={customer.id}
                    className="border-b border-slate-100 hover:bg-slate-50"
                  >
                    <td className="py-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-50 font-semibold text-emerald-700">
                          {customer.name?.charAt(0)?.toUpperCase() || "C"}
                        </div>
                        <div>
                          <p className="font-medium text-slate-800">
                            {customer.name}
                          </p>
                          <p className="text-xs text-slate-400">
                            ID: {customer.id}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="py-4">
                      <div className="space-y-1">
                        <p className="flex items-center gap-2 text-slate-600">
                          <Mail size={14} />
                          {customer.email || "—"}
                        </p>
                        <p className="flex items-center gap-2 text-slate-500">
                          <Phone size={14} />
                          {customer.phone || "—"}
                        </p>
                      </div>
                    </td>

                    <td className="py-4 text-slate-600">
                      {[customer.city, customer.state].filter(Boolean).join(", ") || "—"}
                    </td>

                    <td className="py-4 text-slate-500">
                      {customer.created_at
                        ? new Date(customer.created_at).toLocaleDateString("en-IN")
                        : "—"}
                    </td>

                    <td className="py-4">
                      <button
                        onClick={() => openCustomerDetails(customer.id)}
                        title="View customer details"
                        className="rounded-lg bg-blue-50 p-2 text-blue-700 hover:bg-blue-100"
                      >
                        <Eye size={17} />
                      </button>
                    </td>
                  </tr>
                ))}

                {filteredCustomers.length === 0 && (
                  <tr>
                    <td colSpan="5" className="py-10 text-center text-slate-400">
                      {search
                        ? "No customers match your search."
                        : "No customers found. Add your first customer."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Create customer modal */}
      {modal === "create" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Add New Customer
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Enter customer contact information
                </p>
              </div>

              <button
                onClick={() => setModal("")}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                <X size={19} />
              </button>
            </div>

            <form onSubmit={handleCreateCustomer} className="space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Full Name *
                </label>
                <input
                  required
                  minLength={2}
                  maxLength={150}
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Enter customer name"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2.5 outline-none focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Email Address
                </label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="customer@example.com"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2.5 outline-none focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Phone Number
                </label>
                <input
                  type="tel"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="Enter phone number"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2.5 outline-none focus:border-emerald-600"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    City
                  </label>
                  <input
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                    placeholder="City"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2.5 outline-none focus:border-emerald-600"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    State
                  </label>
                  <input
                    value={form.state}
                    onChange={(e) => setForm({ ...form, state: e.target.value })}
                    placeholder="State"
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
                  {saving ? "Saving..." : "Create Customer"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Customer details modal */}
      {modal === "details" && selectedCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Customer Details
                </h2>
                <p className="text-sm text-slate-500">
                  Customer ID: {selectedCustomer.id}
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
              <div className="flex items-center gap-3 rounded-lg bg-emerald-50 p-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-lg font-bold text-emerald-700">
                  {selectedCustomer.name?.charAt(0)?.toUpperCase() || "C"}
                </div>
                <div>
                  <p className="font-semibold text-slate-900">
                    {selectedCustomer.name}
                  </p>
                  <p className="text-sm text-slate-500">Registered customer</p>
                </div>
              </div>

              {[
                ["Email", selectedCustomer.email],
                ["Phone", selectedCustomer.phone],
                ["City", selectedCustomer.city],
                ["State", selectedCustomer.state],
                [
                  "Registered",
                  selectedCustomer.created_at
                    ? new Date(selectedCustomer.created_at).toLocaleString("en-IN")
                    : null,
                ],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="flex justify-between gap-4 border-b border-slate-100 pb-3 text-sm"
                >
                  <span className="text-slate-500">{label}</span>
                  <span className="text-right font-medium text-slate-800">
                    {value || "—"}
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
