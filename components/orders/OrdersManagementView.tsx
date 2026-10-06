"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";

export interface OrderItem {
  product_retailer_id: string;
  quantity: number;
  item_price: number;
  currency: string;
  name?: string;
  image_url?: string;
}

export interface WhatsAppOrder {
  id: number;
  userId: string;
  conversationId?: number | null;
  contactId?: number | null;
  wamid: string;
  customerPhone: string;
  customerName?: string | null;
  catalogId: string;
  items: OrderItem[];
  itemCount: number;
  customerNote?: string | null;
  totalAmount: string;
  currency: string;
  status: "pending" | "confirmed" | "fulfilled" | "cancelled" | string;
  createdAt: string;
  updatedAt: string;
}

export interface OrderStats {
  totalOrders: number;
  pendingOrders: number;
  fulfilledOrders: number;
  cancelledOrders: number;
  totalRevenue: number;
}

export const OrdersManagementView: React.FC = () => {
  const router = useRouter();
  const [orders, setOrders] = useState<WhatsAppOrder[]>([]);
  const [stats, setStats] = useState<OrderStats>({
    totalOrders: 0,
    pendingOrders: 0,
    fulfilledOrders: 0,
    cancelledOrders: 0,
    totalRevenue: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedOrder, setSelectedOrder] = useState<WhatsAppOrder | null>(null);
  const [updatingStatusId, setUpdatingStatusId] = useState<number | null>(null);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (statusFilter !== "all") params.set("status", statusFilter);

      const res = await fetch(`/api/orders?${params.toString()}`);
      const json = await res.json();

      if (json.success) {
        setOrders(json.orders || []);
        if (json.stats) setStats(json.stats);
      } else {
        setError(json.error || "Failed to load orders");
      }
    } catch (err: any) {
      setError(err.message || "Network error loading orders");
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const handleUpdateStatus = async (orderId: number, newStatus: string) => {
    setUpdatingStatusId(orderId);
    try {
      const res = await fetch(`/api/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      const json = await res.json();
      if (json.success && json.order) {
        setOrders((prev) =>
          prev.map((o) => (o.id === orderId ? { ...o, status: newStatus } : o))
        );
        if (selectedOrder?.id === orderId) {
          setSelectedOrder((prev) => (prev ? { ...prev, status: newStatus } : null));
        }
        // Refresh stats
        fetchOrders();
      } else {
        alert(json.error || "Failed to update status");
      }
    } catch {
      alert("Error updating order status");
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "fulfilled":
        return "bg-emerald-100 text-emerald-800 border-emerald-200";
      case "confirmed":
        return "bg-blue-100 text-blue-800 border-blue-200";
      case "cancelled":
        return "bg-rose-100 text-rose-800 border-rose-200";
      default:
        return "bg-amber-100 text-amber-800 border-amber-200";
    }
  };

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Orders */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Total Orders
            </span>
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center font-bold text-xs">
              📦
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-900">{stats.totalOrders}</span>
            <span className="text-xs text-slate-400">received</span>
          </div>
        </div>

        {/* Pending Orders */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-amber-600 uppercase tracking-wider">
              Pending Action
            </span>
            <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center font-bold text-xs">
              ⏳
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black text-amber-600">{stats.pendingOrders}</span>
            <span className="text-xs text-slate-400">awaiting confirmation</span>
          </div>
        </div>

        {/* Fulfilled Orders */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-emerald-600 uppercase tracking-wider">
              Fulfilled
            </span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold text-xs">
              ✅
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black text-emerald-600">{stats.fulfilledOrders}</span>
            <span className="text-xs text-slate-400">completed</span>
          </div>
        </div>

        {/* Gross Revenue */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Gross Volume
            </span>
            <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold text-xs">
              💰
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-900">
              ${stats.totalRevenue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
            <span className="text-xs text-slate-400">excl. cancelled</span>
          </div>
        </div>
      </div>

      {/* Main Table Card */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        {/* Controls Toolbar */}
        <div className="p-4 sm:p-5 border-b border-slate-200/80 flex flex-col md:flex-row md:items-center justify-between gap-4">
          {/* Status Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            {["all", "pending", "confirmed", "fulfilled", "cancelled"].map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-xl capitalize transition-all cursor-pointer ${
                  statusFilter === st
                    ? "bg-slate-900 text-white shadow-xs"
                    : "bg-slate-100 hover:bg-slate-200 text-slate-600"
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          {/* Search Bar & Refresh */}
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search phone, name, note..."
              className="text-xs px-3.5 py-2 border border-slate-200 rounded-xl w-full sm:w-64 focus:outline-none focus:ring-1 focus:ring-emerald-500 font-medium"
            />
            <button
              onClick={fetchOrders}
              title="Refresh"
              className="p-2 border border-slate-200 rounded-xl hover:bg-slate-50 text-slate-600 transition-colors cursor-pointer"
            >
              🔄
            </button>
          </div>
        </div>

        {/* Orders Table */}
        {loading ? (
          <div className="p-12 text-center text-xs text-slate-400">
            Loading WhatsApp orders...
          </div>
        ) : error ? (
          <div className="p-6 bg-rose-50 text-rose-700 text-xs font-medium border-b border-rose-100">
            {error}
          </div>
        ) : orders.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center text-xl mx-auto text-slate-400">
              🛒
            </div>
            <h4 className="text-sm font-semibold text-slate-800">No Orders Found</h4>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              When customers submit shopping carts via WhatsApp, incoming orders will populate here with line items and fulfillment controls.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/70 border-b border-slate-200/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-4">Order ID</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Cart Items</th>
                  <th className="py-3 px-4">Total</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orders.map((order) => {
                  const firstItem = order.items[0];
                  const remainingCount = order.items.length - 1;

                  return (
                    <tr
                      key={order.id}
                      className="hover:bg-slate-50/60 transition-colors cursor-pointer"
                      onClick={() => setSelectedOrder(order)}
                    >
                      {/* Order ID */}
                      <td className="py-3.5 px-4 font-mono font-bold text-slate-900">
                        #{order.id}
                      </td>

                      {/* Customer Info */}
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-900">
                          {order.customerName || "WhatsApp Customer"}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          {order.customerPhone}
                        </div>
                      </td>

                      {/* Items Preview */}
                      <td className="py-3.5 px-4 max-w-[200px]">
                        {firstItem ? (
                          <div className="truncate">
                            <span className="font-semibold text-slate-800">
                              {firstItem.quantity}x {firstItem.product_retailer_id}
                            </span>
                            {remainingCount > 0 && (
                              <span className="text-[10px] ml-1.5 px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-medium">
                                +{remainingCount} more
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400">Empty cart</span>
                        )}
                        {order.customerNote && (
                          <div className="text-[10px] text-slate-400 italic truncate mt-0.5">
                            &quot;{order.customerNote}&quot;
                          </div>
                        )}
                      </td>

                      {/* Total Amount */}
                      <td className="py-3.5 px-4 font-bold text-emerald-700">
                        {order.currency} {order.totalAmount}
                      </td>

                      {/* Status Badge */}
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-bold border uppercase tracking-wider ${getStatusBadge(
                            order.status
                          )}`}
                        >
                          {order.status}
                        </span>
                      </td>

                      {/* Date */}
                      <td className="py-3.5 px-4 text-slate-500 text-[11px]">
                        {new Date(order.createdAt).toLocaleDateString([], {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </td>

                      {/* Action buttons */}
                      <td
                        className="py-3.5 px-4 text-right space-x-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          onClick={() => setSelectedOrder(order)}
                          className="px-2.5 py-1 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg font-medium transition-colors cursor-pointer"
                        >
                          Details
                        </button>
                        <button
                          onClick={() => {
                            const clean = order.customerPhone.replace(/\D/g, "");
                            router.push(`/live-chats?phone=${clean}`);
                          }}
                          className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 rounded-lg font-semibold transition-colors cursor-pointer"
                        >
                          Chat
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Order Details Slide-Over Drawer */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="w-full max-w-md bg-white h-full shadow-2xl flex flex-col overflow-hidden animate-in slide-in-from-right duration-150">
            {/* Drawer Header */}
            <div className="p-5 border-b border-slate-200/80 flex items-center justify-between bg-slate-50/50">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold text-xs">
                  🛍️
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Order #{selectedOrder.id}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Received {new Date(selectedOrder.createdAt).toLocaleString()}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedOrder(null)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Drawer Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {/* Customer Contact Card */}
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200/80 space-y-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                  Customer Information
                </span>
                <div className="flex justify-between items-center text-xs">
                  <span className="font-semibold text-slate-900">
                    {selectedOrder.customerName || "WhatsApp Customer"}
                  </span>
                  <span className="font-mono text-slate-600">
                    {selectedOrder.customerPhone}
                  </span>
                </div>
                <button
                  onClick={() => {
                    const clean = selectedOrder.customerPhone.replace(/\D/g, "");
                    router.push(`/live-chats?phone=${clean}`);
                  }}
                  className="w-full mt-2 py-1.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <span>Open Live Chat Conversation</span>
                  <span>↗</span>
                </button>
              </div>

              {/* Status Selector */}
              <div className="space-y-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                  Fulfillment Status
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {["pending", "confirmed", "fulfilled", "cancelled"].map((st) => (
                    <button
                      key={st}
                      disabled={updatingStatusId === selectedOrder.id}
                      onClick={() => handleUpdateStatus(selectedOrder.id, st)}
                      className={`py-2 px-3 rounded-xl text-xs font-semibold capitalize border transition-all cursor-pointer ${
                        selectedOrder.status === st
                          ? "bg-slate-900 text-white border-slate-900 shadow-xs"
                          : "bg-white hover:bg-slate-50 text-slate-700 border-slate-200"
                      }`}
                    >
                      {updatingStatusId === selectedOrder.id && selectedOrder.status === st
                        ? "Updating..."
                        : st}
                    </button>
                  ))}
                </div>
              </div>

              {/* Items Breakdown */}
              <div className="space-y-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                  Line Items ({selectedOrder.items.length})
                </span>
                <div className="divide-y divide-slate-100 border border-slate-200/80 rounded-xl overflow-hidden bg-white">
                  {selectedOrder.items.map((item, idx) => (
                    <div key={idx} className="p-3 flex items-center justify-between text-xs">
                      <div>
                        <div className="font-semibold text-slate-900">
                          {item.product_retailer_id}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Qty: {item.quantity} × {item.currency || selectedOrder.currency}{" "}
                          {item.item_price}
                        </div>
                      </div>
                      <div className="font-bold text-slate-900">
                        {item.currency || selectedOrder.currency}{" "}
                        {(item.quantity * item.item_price).toFixed(2)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Delivery Note */}
              {selectedOrder.customerNote && (
                <div className="p-4 bg-amber-50/70 border border-amber-200/70 rounded-xl space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800 block">
                    Customer Note / Instructions
                  </span>
                  <p className="text-xs text-amber-900 leading-relaxed">
                    {selectedOrder.customerNote}
                  </p>
                </div>
              )}

              {/* Total Calculation Card */}
              <div className="p-4 bg-slate-900 text-white rounded-xl flex items-center justify-between shadow-xs">
                <span className="text-xs font-semibold text-slate-300">Total Order Amount:</span>
                <span className="text-base font-black text-emerald-400">
                  {selectedOrder.currency} {selectedOrder.totalAmount}
                </span>
              </div>
            </div>

            {/* Drawer Footer */}
            <div className="p-4 border-t border-slate-200/80 bg-slate-50/50 flex justify-end">
              <button
                onClick={() => setSelectedOrder(null)}
                className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
              >
                Close Details
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
