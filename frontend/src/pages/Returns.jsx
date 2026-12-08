
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  RefreshCcw,
  Search,
  Eye,
  CheckCircle,
  XCircle,
  PackageCheck,
  Wallet,
  X,
  AlertCircle,
} from "lucide-react";

import {
  getReturns,
  getReturnById,
  approveReturn,
  rejectReturn,
  completeReturn,
  createRefund,
  getReturnRefunds,
  updateRefundStatus,
} from "../services/api";

const statusStyles = {
  REQUESTED: "bg-amber-100 text-amber-700",
  APPROVED: "bg-blue-100 text-blue-700",
  REJECTED: "bg-red-100 text-red-700",
  COMPLETED: "bg-emerald-100 text-emerald-700",
};

const refundStatusStyles = {
  PENDING: "bg-amber-100 text-amber-700",
  SUCCESS: "bg-emerald-100 text-emerald-700",
  FAILED: "bg-red-100 text-red-700",
};

const money = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value || 0));

export default function Returns() {
  const [returns, setReturns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("ALL");

  const [selectedReturn, setSelectedReturn] = useState(null);
  const [refunds, setRefunds] = useState([]);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [actionLoading, setActionLoading] = useState(false);

  const [rejectReason, setRejectReason] = useState("");
  const [refundAmount, setRefundAmount] = useState("");
  const [refundMethod, setRefundMethod] = useState("UPI");
  const [paymentId, setPaymentId] = useState("");
  const [transactionReference, setTransactionReference] = useState("");

  // Load all returns
  const loadReturns = useCallback(async () => {
    try {
      setError("");
      const response = await getReturns();
      setReturns(response.data);
    } catch (err) {
      setError(
        err.response?.data?.detail || "Unable to load returns."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReturns();
  }, [loadReturns]);

  // Load return details and refund history
  const loadDetails = async (returnId) => {
    try {
      setError("");

      const [detailsResponse, refundsResponse] = await Promise.all([
        getReturnById(returnId),
        getReturnRefunds(returnId),
      ]);

      setSelectedReturn(detailsResponse.data);
      setRefunds(refundsResponse.data);

      const expectedAmount = detailsResponse.data.items.reduce(
        (total, item) =>
          total + Number(item.refund_amount || 0),
        0
      );

      const reservedAmount = refundsResponse.data
        .filter((refund) =>
          ["PENDING", "SUCCESS"].includes(refund.refund_status)
        )
        .reduce(
          (total, refund) => total + Number(refund.amount || 0),
          0
        );

      setRefundAmount(
        String(Math.max(0, expectedAmount - reservedAmount).toFixed(2))
      );
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "Unable to load return details or refund history."
      );
    }
  };

  // Search and filtering
  const filteredReturns = useMemo(() => {
    return returns.filter((item) => {
      const matchesStatus =
        filter === "ALL" || item.return_status === filter;

      const query = search.toLowerCase();

      const matchesSearch =
        String(item.id).includes(query) ||
        String(item.order_id).includes(query) ||
        (item.order_number || "").toLowerCase().includes(query) ||
        (item.return_reason || "").toLowerCase().includes(query);

      return matchesStatus && matchesSearch;
    });
  }, [returns, filter, search]);

  // Summary
  const summary = useMemo(
    () => ({
      total: returns.length,
      requested: returns.filter(
        (r) => r.return_status === "REQUESTED"
      ).length,
      approved: returns.filter(
        (r) => r.return_status === "APPROVED"
      ).length,
      completed: returns.filter(
        (r) => r.return_status === "COMPLETED"
      ).length,
    }),
    [returns]
  );

  // Common action handler
  const performAction = async (action, message) => {
    try {
      setActionLoading(true);
      setError("");
      setSuccess("");

      await action();

      setSuccess(message);
      await loadReturns();

      if (selectedReturn) {
        await loadDetails(selectedReturn.return.id);
      }
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "Action failed. Please try again."
      );
    } finally {
      setActionLoading(false);
    }
  };

  // Approve
  const handleApprove = (returnId) =>
    performAction(
      () => approveReturn(returnId),
      "Return approved successfully."
    );

  // Reject
  const handleReject = (returnId) => {
    if (rejectReason.trim().length < 3) {
      setError(
        "Please enter a rejection reason (at least 3 characters)."
      );
      return;
    }

    performAction(
      () => rejectReturn(returnId, rejectReason),
      "Return rejected successfully."
    );

    setRejectReason("");
  };

  // Complete and restock
  const handleComplete = () => {
    if (!selectedReturn) return;

    const items = selectedReturn.items.map((item) => ({
      order_item_id: item.order_item_id,
      restockable: Boolean(item.restockable),
    }));

    performAction(
      () => completeReturn(selectedReturn.return.id, items),
      "Return completed and inventory updated."
    );
  };

  // Create refund
  const handleRefund = async () => {
    if (!selectedReturn) return;

    const amount = Number(refundAmount);

    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Enter a valid refund amount.");
      return;
    }

    try {
      setActionLoading(true);
      setError("");
      setSuccess("");

      await createRefund(selectedReturn.return.id, {
        amount,
        refund_method: refundMethod,
        payment_id: paymentId ? Number(paymentId) : null,
      });

      setSuccess("Refund request created successfully.");

      await loadDetails(selectedReturn.return.id);
    } catch (err) {
      setError(
        err.response?.data?.detail || "Unable to create refund."
      );
    } finally {
      setActionLoading(false);
    }
  };

  // Update pending refund status
  const handleRefundStatus = async (refundId, status) => {
    if (status === "SUCCESS") {
      if (!transactionReference.trim()) {
        setError(
          "Enter the actual refund transaction reference first."
        );
        return;
      }

      const confirmed = window.confirm(
        "Confirm that this refund has actually been processed?"
      );

      if (!confirmed) return;
    }

    try {
      setActionLoading(true);
      setError("");
      setSuccess("");

      await updateRefundStatus(
        refundId,
        status,
        status === "SUCCESS"
          ? transactionReference.trim()
          : null
      );

      setSuccess(`Refund marked as ${status}.`);
      setTransactionReference("");

      await loadDetails(selectedReturn.return.id);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "Unable to update refund status."
      );
    } finally {
      setActionLoading(false);
    }
  };

  // Close details modal
  const closeDetails = () => {
    setSelectedReturn(null);
    setRefunds([]);
    setRejectReason("");
    setPaymentId("");
    setTransactionReference("");
    setError("");
    setSuccess("");
  };

  return (
    <div className="space-y-7">

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Returns Management
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage customer returns, inventory restocking and refunds.
          </p>
        </div>

        <button
          onClick={() => {
            setLoading(true);
            loadReturns();
          }}
          className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <RefreshCcw size={16} />
          Refresh
        </button>
      </div>

      {/* Notifications */}
      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle size={18} />
          {error}
          <button
            onClick={() => setError("")}
            className="ml-auto"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {success && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
          {success}
        </div>
      )}

      {/* Summary cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            title: "Total Returns",
            value: summary.total,
            icon: RefreshCcw,
            color: "bg-blue-50 text-blue-600",
          },
          {
            title: "Requested",
            value: summary.requested,
            icon: AlertCircle,
            color: "bg-amber-50 text-amber-600",
          },
          {
            title: "Approved",
            value: summary.approved,
            icon: CheckCircle,
            color: "bg-indigo-50 text-indigo-600",
          },
          {
            title: "Completed",
            value: summary.completed,
            icon: PackageCheck,
            color: "bg-emerald-50 text-emerald-600",
          },
        ].map((card) => {
          const Icon = card.icon;

          return (
            <div
              key={card.title}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm text-slate-500">
                  {card.title}
                </p>
                <div className={`rounded-lg p-2 ${card.color}`}>
                  <Icon size={19} />
                </div>
              </div>

              <p className="mt-4 text-3xl font-bold text-slate-900">
                {card.value}
              </p>
            </div>
          );
        })}
      </div>

      {/* Returns table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 p-5">
          <h2 className="font-semibold text-slate-800">
            Return Requests
          </h2>

          <div className="flex flex-wrap gap-3">
            <div className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2">
              <Search size={16} className="text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search returns..."
                className="w-40 text-sm outline-none"
              />
            </div>

            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none"
            >
              <option value="ALL">All Statuses</option>
              <option value="REQUESTED">Requested</option>
              <option value="APPROVED">Approved</option>
              <option value="REJECTED">Rejected</option>
              <option value="COMPLETED">Completed</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="p-12 text-center text-sm text-slate-500">
            Loading returns...
          </div>
        ) : filteredReturns.length === 0 ? (
          <div className="p-12 text-center">
            <RefreshCcw
              className="mx-auto text-slate-300"
              size={35}
            />
            <p className="mt-3 font-medium text-slate-700">
              No return requests found
            </p>
            <p className="mt-1 text-sm text-slate-400">
              Return requests will appear here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-4">Return ID</th>
                  <th className="px-5 py-4">Order</th>
                  <th className="px-5 py-4">Reason</th>
                  <th className="px-5 py-4">Expected Refund</th>
                  <th className="px-5 py-4">Status</th>
                  <th className="px-5 py-4 text-right">Action</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {filteredReturns.map((item) => (
                  <tr
                    key={item.id}
                    className="hover:bg-slate-50"
                  >
                    <td className="px-5 py-4 font-semibold text-slate-800">
                      #{item.id}
                    </td>

                    <td className="px-5 py-4 text-slate-600">
                      {item.order_number || `#${item.order_id}`}
                    </td>

                    <td className="max-w-56 px-5 py-4 text-slate-600">
                      <span className="line-clamp-2">
                        {item.return_reason || "No reason provided"}
                      </span>
                    </td>

                    <td className="px-5 py-4 font-medium text-slate-800">
                      {money(item.expected_refund_amount)}
                    </td>

                    <td className="px-5 py-4">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${
                          statusStyles[item.return_status] ||
                          "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {item.return_status}
                      </span>
                    </td>

                    <td className="px-5 py-4 text-right">
                      <button
                        onClick={() => loadDetails(item.id)}
                        className="inline-flex items-center gap-2 rounded-lg bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                      >
                        <Eye size={15} />
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="border-t border-slate-200 px-5 py-3 text-xs text-slate-500">
          Showing {filteredReturns.length} of {returns.length} return requests
        </div>
      </div>

      {/* Return details modal */}
      {selectedReturn && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white shadow-2xl">

            <div className="sticky top-0 flex items-center justify-between border-b border-slate-200 bg-white p-5">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Return #{selectedReturn.return.id}
                </h2>
                <p className="text-xs text-slate-500">
                  Order: {selectedReturn.return.order_number}
                </p>
              </div>

              <button
                onClick={closeDetails}
                className="rounded-lg p-2 hover:bg-slate-100"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-6 p-5">

              {/* Return information */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-slate-500">
                    Return Status
                  </p>
                  <span
                    className={`mt-2 inline-block rounded-full px-3 py-1 text-xs font-semibold ${
                      statusStyles[selectedReturn.return.return_status]
                    }`}
                  >
                    {selectedReturn.return.return_status}
                  </span>
                </div>

                <div>
                  <p className="text-xs text-slate-500">
                    Return Reason
                  </p>
                  <p className="mt-2 text-sm font-medium text-slate-800">
                    {selectedReturn.return.return_reason}
                  </p>
                </div>
              </div>

              {/* Returned items */}
              <div>
                <h3 className="mb-3 font-semibold text-slate-800">
                  Returned Products
                </h3>

                <div className="overflow-x-auto rounded-lg border border-slate-200">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 text-xs text-slate-500">
                      <tr>
                        <th className="p-3 text-left">Product</th>
                        <th className="p-3">Quantity</th>
                        <th className="p-3">Refund Value</th>
                        <th className="p-3">Restock</th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-slate-100">
                      {selectedReturn.items.map((item) => (
                        <tr key={item.id}>
                          <td className="p-3">
                            <p className="font-medium text-slate-800">
                              {item.product_name}
                            </p>
                            <p className="text-xs text-slate-400">
                              {item.sku}
                            </p>
                          </td>

                          <td className="p-3 text-center">
                            {item.quantity}
                          </td>

                          <td className="p-3 text-center">
                            {money(item.refund_amount)}
                          </td>

                          <td className="p-3 text-center">
                            {selectedReturn.return.return_status ===
                            "APPROVED" ? (
                              <input
                                type="checkbox"
                                checked={Boolean(item.restockable)}
                                onChange={(e) =>
                                  setSelectedReturn((current) => ({
                                    ...current,
                                    items: current.items.map((row) =>
                                      row.id === item.id
                                        ? {
                                            ...row,
                                            restockable: e.target.checked,
                                          }
                                        : row
                                    ),
                                  }))
                                }
                                className="h-4 w-4 accent-emerald-600"
                              />
                            ) : (
                              <span className="text-xs text-slate-500">
                                {item.restockable
                                  ? "Restockable"
                                  : "Not restockable"}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Approve and reject */}
              {selectedReturn.return.return_status === "REQUESTED" && (
                <div className="space-y-3 rounded-xl border border-slate-200 p-4">
                  <h3 className="font-semibold text-slate-800">
                    Review Request
                  </h3>

                  <input
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    placeholder="Reason for rejection"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-500"
                  />

                  <div className="flex flex-wrap gap-3">
                    <button
                      disabled={actionLoading}
                      onClick={() =>
                        handleApprove(selectedReturn.return.id)
                      }
                      className="flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                    >
                      <CheckCircle size={16} />
                      Approve
                    </button>

                    <button
                      disabled={actionLoading}
                      onClick={() =>
                        handleReject(selectedReturn.return.id)
                      }
                      className="flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                    >
                      <XCircle size={16} />
                      Reject
                    </button>
                  </div>
                </div>
              )}

              {/* Complete return */}
              {selectedReturn.return.return_status === "APPROVED" && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                  <h3 className="font-semibold text-emerald-900">
                    Complete Return
                  </h3>

                  <p className="mt-1 text-xs text-emerald-700">
                    Select which inspected items can be returned to sellable inventory.
                  </p>

                  <button
                    disabled={actionLoading}
                    onClick={handleComplete}
                    className="mt-4 flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    <PackageCheck size={16} />
                    Complete Return
                  </button>
                </div>
              )}

              {/* Refund management */}
              {selectedReturn.return.return_status === "COMPLETED" && (
                <div className="space-y-4 rounded-xl border border-slate-200 p-4">

                  <div>
                    <h3 className="font-semibold text-slate-800">
                      Refund Management
                    </h3>
                    <p className="mt-1 text-xs text-slate-500">
                      Create refunds and manage their processing history.
                    </p>
                  </div>

                  {/* Create refund */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={refundAmount}
                      onChange={(e) => setRefundAmount(e.target.value)}
                      placeholder="Refund amount"
                      className="rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none"
                    />

                    <select
                      value={refundMethod}
                      onChange={(e) => setRefundMethod(e.target.value)}
                      className="rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none"
                    >
                      <option value="UPI">UPI</option>
                      <option value="CASH">Cash</option>
                      <option value="CARD">Card</option>
                      <option value="NET_BANKING">Net Banking</option>
                    </select>

                    <input
                      type="number"
                      min="1"
                      value={paymentId}
                      onChange={(e) => setPaymentId(e.target.value)}
                      placeholder="Payment ID (optional)"
                      className="rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none"
                    />
                  </div>

                  <button
                    disabled={actionLoading}
                    onClick={handleRefund}
                    className="flex items-center gap-2 rounded-lg bg-[#14243A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                  >
                    <Wallet size={16} />
                    Create Refund
                  </button>

                  {/* Refund history */}
                  <div>
                    <h4 className="mb-3 text-sm font-semibold text-slate-800">
                      Refund History
                    </h4>

                    {refunds.length === 0 ? (
                      <p className="text-sm text-slate-400">
                        No refunds recorded yet.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {refunds.map((refund) => (
                          <div
                            key={refund.id}
                            className="space-y-3 rounded-lg bg-slate-50 p-3"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <div>
                                <p className="text-sm font-semibold text-slate-800">
                                  {money(refund.amount)}
                                </p>
                                <p className="text-xs text-slate-500">
                                  {refund.refund_method} · Refund #{refund.id}
                                </p>
                                <p className="text-xs text-slate-500">
                                  Payment ID: {refund.payment_id ?? "Not linked"}
                                </p>
                                {refund.transaction_reference && (
                                  <p className="text-xs text-slate-500">
                                    Reference: {refund.transaction_reference}
                                  </p>
                                )}
                              </div>

                              <span
                                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                                  refundStatusStyles[refund.refund_status] ||
                                  "bg-slate-100 text-slate-600"
                                }`}
                              >
                                {refund.refund_status}
                              </span>
                            </div>

                            {/* Update pending refund */}
                            {refund.refund_status === "PENDING" && (
                              <div className="space-y-2 border-t border-slate-200 pt-3">
                                <input
                                  value={transactionReference}
                                  onChange={(e) =>
                                    setTransactionReference(e.target.value)
                                  }
                                  placeholder="Actual refund transaction reference"
                                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none"
                                />

                                <div className="flex flex-wrap gap-2">
                                  <button
                                    disabled={actionLoading}
                                    onClick={() =>
                                      handleRefundStatus(
                                        refund.id,
                                        "SUCCESS"
                                      )
                                    }
                                    className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                                  >
                                    Mark Successful
                                  </button>

                                  <button
                                    disabled={actionLoading}
                                    onClick={() =>
                                      handleRefundStatus(
                                        refund.id,
                                        "FAILED"
                                      )
                                    }
                                    className="rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                                  >
                                    Mark Failed
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="border-t border-slate-200 p-4 text-right">
              <button
                onClick={closeDetails}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
