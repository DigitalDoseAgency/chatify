"use client";

import React, { useState, useMemo } from "react";
import { type MetaProductItem } from "@/lib/meta/catalog";

interface ProductInventoryTableProps {
  products: MetaProductItem[];
  isLoading: boolean;
  selectedCatalogId: string;
  catalogName?: string;
  onAddProduct: () => void;
  onEditProduct: (product: MetaProductItem) => void;
  onDeleteProduct: (product: MetaProductItem) => void;
  onRefresh: () => void;
  isRefreshing: boolean;
}

export function ProductInventoryTable({
  products,
  isLoading,
  selectedCatalogId,
  catalogName,
  onAddProduct,
  onEditProduct,
  onDeleteProduct,
  onRefresh,
  isRefreshing,
}: ProductInventoryTableProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [activeTooltipProductId, setActiveTooltipProductId] = useState<string | null>(null);
  const [productToDelete, setProductToDelete] = useState<MetaProductItem | null>(null);

  // Filtered products
  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      // Review status filter
      if (statusFilter !== "all") {
        const pStatus = (p.review_status || "approved").toLowerCase();
        if (pStatus !== statusFilter) return false;
      }

      // Search query filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesSku = p.retailer_id.toLowerCase().includes(q);
        const matchesName = p.name.toLowerCase().includes(q);
        const matchesBrand = p.brand?.toLowerCase().includes(q) || false;
        const matchesCategory = p.category?.toLowerCase().includes(q) || false;
        const matchesDesc = p.description?.toLowerCase().includes(q) || false;
        return matchesSku || matchesName || matchesBrand || matchesCategory || matchesDesc;
      }

      return true;
    });
  }, [products, searchQuery, statusFilter]);

  // Counts for summary pills
  const stats = useMemo(() => {
    let approved = 0;
    let pending = 0;
    let rejected = 0;
    for (const p of products) {
      const st = (p.review_status || "approved").toLowerCase();
      if (st === "approved") approved++;
      else if (st === "pending") pending++;
      else if (st === "rejected") rejected++;
    }
    return { total: products.length, approved, pending, rejected };
  }, [products]);

  return (
    <div className="bg-white rounded-xl border border-slate-200/90 shadow-2xs overflow-hidden">
      {/* Table Header Bar */}
      <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-50/50">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-slate-800">
              Product Inventory
            </h2>
            <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-slate-100 text-slate-700 border border-slate-200">
              {products.length} {products.length === 1 ? "item" : "items"}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Manage product items, pricing, review compliance, and availability.
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2.5">
          <button
            onClick={onRefresh}
            disabled={isRefreshing || isLoading}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-colors shadow-2xs disabled:opacity-50 cursor-pointer"
            title="Reload latest product catalog data from WhatsApp Business"
          >
            <svg
              className={`w-4 h-4 text-slate-500 ${isRefreshing ? "animate-spin text-emerald-600" : ""}`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            <span>{isRefreshing ? "Syncing..." : "Sync Storefront"}</span>
          </button>

          <button
            onClick={onAddProduct}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-lg bg-[#008069] hover:bg-[#006e5a] text-white shadow-xs transition-colors cursor-pointer"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
            </svg>
            <span>Add Product</span>
          </button>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="p-4 border-b border-slate-100 bg-white flex flex-col sm:flex-row items-center justify-between gap-3">
        {/* Search */}
        <div className="relative w-full sm:w-72">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search SKU, title, brand..."
            className="w-full pl-9 pr-4 py-2 text-xs rounded-lg border border-slate-200 bg-white text-slate-800 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
          />
          <svg className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          {searchQuery && (
            <button
              onClick={() => setSearchQuery("")}
              className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0">
          <button
            onClick={() => setStatusFilter("all")}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              statusFilter === "all"
                ? "bg-slate-800 text-white shadow-2xs"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            All ({stats.total})
          </button>
          <button
            onClick={() => setStatusFilter("approved")}
            className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              statusFilter === "approved"
                ? "bg-emerald-600 text-white"
                : "text-emerald-700 bg-emerald-50/60 hover:bg-emerald-50 border border-emerald-200/60"
            }`}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            Approved ({stats.approved})
          </button>
          <button
            onClick={() => setStatusFilter("pending")}
            className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              statusFilter === "pending"
                ? "bg-amber-600 text-white"
                : "text-amber-700 bg-amber-50/60 hover:bg-amber-50 border border-amber-200/60"
            }`}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
            Under Review ({stats.pending})
          </button>
          <button
            onClick={() => setStatusFilter("rejected")}
            className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              statusFilter === "rejected"
                ? "bg-red-600 text-white"
                : "text-red-700 bg-red-50/60 hover:bg-red-50 border border-red-200/60"
            }`}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
            Rejected ({stats.rejected})
          </button>
        </div>
      </div>

      {/* Loading Skeleton */}
      {isLoading ? (
        <div className="p-12 text-center space-y-3">
          <div className="w-8 h-8 mx-auto border-3 border-emerald-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-xs text-slate-500">
            Loading product items from WhatsApp catalog...
          </p>
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="p-12 text-center space-y-3">
          <div className="w-12 h-12 mx-auto rounded-full bg-slate-100 text-slate-400 flex items-center justify-center">
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
            </svg>
          </div>
          <h3 className="text-sm font-semibold text-slate-800">
            {products.length === 0
              ? "No products in this catalog yet"
              : "No matching products found"}
          </h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            {products.length === 0
              ? "Add your first product with SKU, title, price, and image to showcase it to WhatsApp customers."
              : `No items matched your current filter or query "${searchQuery}".`}
          </p>
          {products.length === 0 ? (
            <button
              onClick={onAddProduct}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 transition-colors cursor-pointer shadow-xs"
            >
              Add First Product
            </button>
          ) : (
            <button
              onClick={() => {
                setSearchQuery("");
                setStatusFilter("all");
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer"
            >
              Clear Filters
            </button>
          )}
        </div>
      ) : (
        /* Inventory Table */
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/80 border-b border-slate-200 text-slate-500 font-semibold uppercase tracking-wider text-[10px]">
              <tr>
                <th className="py-3 px-4">Product</th>
                <th className="py-3 px-4">SKU / Retailer ID</th>
                <th className="py-3 px-4">Price</th>
                <th className="py-3 px-4">Availability</th>
                <th className="py-3 px-4">Policy Review</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredProducts.map((product) => {
                const status = (product.review_status || "approved").toLowerCase();
                const isRejected = status === "rejected";
                const isPending = status === "pending";
                const isApproved = status === "approved";

                return (
                  <tr
                    key={product.id || product.retailer_id}
                    onClick={(e) => {
                      if ((e.target as HTMLElement).closest("button, a, input")) return;
                      onEditProduct(product);
                    }}
                    className="hover:bg-slate-50/80 transition-colors group cursor-pointer"
                  >
                    {/* Thumbnail & Title */}
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => onEditProduct(product)}
                          className="shrink-0 relative group/thumb cursor-pointer focus:outline-hidden"
                          title="Click to edit product"
                        >
                          <img
                            src={product.image_url || "/placeholder-image.png"}
                            alt={product.name}
                            className="w-11 h-11 rounded-lg object-cover bg-slate-100 border border-slate-200 group-hover/thumb:border-emerald-500 transition-colors"
                            onError={(e) => {
                              (e.target as HTMLImageElement).src =
                                "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='44' height='44' viewBox='0 0 24 24' fill='none' stroke='%23888' stroke-width='2'%3E%3Crect x='3' y='3' width='18' height='18' rx='2' ry='2'/%3E%3Ccircle cx='8.5' cy='8.5' r='1.5'/%3E%3Cpolyline points='21 15 16 10 5 21'/%3E%3C/svg%3E";
                            }}
                          />
                        </button>
                        <div className="min-w-0 max-w-xs">
                          <button
                            type="button"
                            onClick={() => onEditProduct(product)}
                            className="font-bold text-slate-800 hover:text-emerald-700 transition-colors truncate text-left block w-full cursor-pointer focus:outline-hidden"
                            title={`Click to edit ${product.name}`}
                          >
                            {product.name}
                          </button>
                          <div className="flex items-center gap-2 text-[11px] text-slate-500 mt-0.5">
                            {product.brand && (
                              <span className="truncate">{product.brand}</span>
                            )}
                            {product.brand && product.category && <span>•</span>}
                            {product.category && (
                              <span className="truncate">{product.category}</span>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* SKU */}
                    <td className="py-3 px-4">
                      <span className="font-mono text-xs px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200 select-all">
                        {product.retailer_id}
                      </span>
                    </td>

                    {/* Price */}
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-800">
                        {product.price || "—"}
                      </div>
                      {product.sale_price && (
                        <div className="text-[10px] text-emerald-600 line-through">
                          {product.sale_price}
                        </div>
                      )}
                    </td>

                    {/* Stock Availability */}
                    <td className="py-3 px-4">
                      {product.availability === "in stock" ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          In Stock
                        </span>
                      ) : product.availability === "out of stock" ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                          Out of Stock
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                          {product.availability || "Available"}
                        </span>
                      )}
                    </td>

                    {/* Meta Policy Review Badge */}
                    <td className="py-3 px-4 relative">
                      {isApproved ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <svg className="w-3 h-3 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7" />
                          </svg>
                          <span>Approved</span>
                        </span>
                      ) : isPending ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                          <svg className="w-3 h-3 animate-spin text-amber-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                          </svg>
                          <span>Under Review</span>
                        </span>
                      ) : isRejected ? (
                        <div className="relative inline-block">
                          <button
                            type="button"
                            onClick={() =>
                              setActiveTooltipProductId(
                                activeTooltipProductId === product.id ? null : product.id
                              )
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-red-50 text-red-700 border border-red-200 cursor-pointer hover:bg-red-100 transition-colors"
                          >
                            <svg className="w-3 h-3 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                            </svg>
                            <span>Rejected</span>
                            <svg className="w-2.5 h-2.5 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                            </svg>
                          </button>

                          {/* Rejection Reasons Popover */}
                          {activeTooltipProductId === product.id && (
                            <div className="absolute z-20 left-0 mt-1 w-64 p-3 bg-white rounded-lg shadow-xl border border-red-200 text-[11px] text-slate-700 space-y-1.5 animate-in fade-in">
                              <div className="font-bold text-red-600 flex items-center justify-between">
                                <span>Policy Violation Reasons:</span>
                                <button
                                  onClick={() => setActiveTooltipProductId(null)}
                                  className="text-slate-400 hover:text-slate-600"
                                >
                                  ×
                                </button>
                              </div>
                              {product.review_rejection_reasons &&
                              product.review_rejection_reasons.length > 0 ? (
                                <ul className="list-disc pl-4 space-y-1 text-slate-600">
                                  {product.review_rejection_reasons.map((r, i) => (
                                    <li key={i}>{r}</li>
                                  ))}
                                </ul>
                              ) : (
                                <p className="text-slate-500">
                                  Item does not meet WhatsApp Commerce Policy guidelines.
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-700">
                          {status}
                        </span>
                      )}
                    </td>

                    {/* Actions */}
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        {product.url && (
                          <a
                            href={product.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1.5 text-slate-400 hover:text-emerald-600 rounded-lg hover:bg-slate-100 transition-colors"
                            title="View product on website"
                          >
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                            </svg>
                          </a>
                        )}

                        <button
                          type="button"
                          onClick={() => onEditProduct(product)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg shadow-2xs hover:border-slate-300 transition-colors cursor-pointer"
                          title="Edit product details"
                        >
                          <svg className="w-3.5 h-3.5 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                          </svg>
                          <span>Edit</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setProductToDelete(product)}
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors cursor-pointer"
                          title="Delete product item"
                        >
                          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {productToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-emerald-950/40 backdrop-blur-xs animate-in fade-in">
          <div className="w-full max-w-md bg-white rounded-xl shadow-2xl border border-slate-200 p-6 space-y-4">
            <div className="w-12 h-12 rounded-full bg-red-50 border border-red-200 text-red-600 flex items-center justify-center mx-auto">
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
            </div>
            <div className="text-center space-y-1">
              <h3 className="text-base font-bold text-slate-800">
                Delete Product Item?
              </h3>
              <p className="text-xs text-slate-500">
                Are you sure you want to delete{" "}
                <strong className="text-slate-800">
                  {productToDelete.name}
                </strong>{" "}
                (SKU: {productToDelete.retailer_id}) from your WhatsApp catalog?
              </p>
            </div>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setProductToDelete(null)}
                className="px-4 py-2 text-xs font-semibold rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = productToDelete;
                  setProductToDelete(null);
                  onDeleteProduct(target);
                }}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-red-600 hover:bg-red-700 text-white shadow-xs cursor-pointer"
              >
                Delete Product
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
