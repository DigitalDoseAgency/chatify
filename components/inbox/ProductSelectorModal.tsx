"use client";

import React, { useState, useEffect, useMemo } from "react";
import { type MetaCatalog, type MetaProductItem } from "@/lib/meta/catalog";
import {
  buildSingleProductMessage,
  buildMultiProductMessage,
} from "@/lib/meta/interactive-messages";
import {
  ShoppingBagIcon,
  XMarkIcon,
  SearchIcon,
  CheckIcon,
  SpinnerIcon,
  ExclamationTriangleIcon,
} from "./icons";

interface ProductSelectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSendProductMessage: (
    interactiveData: Record<string, unknown>,
    summaryText?: string
  ) => Promise<void>;
  customerName?: string;
}

export const ProductSelectorModal: React.FC<ProductSelectorModalProps> = ({
  isOpen,
  onClose,
  onSendProductMessage,
  customerName,
}) => {
  // Catalogs & Active Catalog State
  const [catalogs, setCatalogs] = useState<MetaCatalog[]>([]);
  const [activeCatalogId, setActiveCatalogId] = useState<string | null>(null);
  const [selectedCatalogId, setSelectedCatalogId] = useState<string | null>(null);
  const [loadingCatalogs, setLoadingCatalogs] = useState(false);

  // Products State
  const [products, setProducts] = useState<MetaProductItem[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [search, setSearch] = useState("");

  // Mode: "single" | "multi"
  const [mode, setMode] = useState<"single" | "multi">("single");

  // Single Product Selection
  const [selectedSingleRetailerId, setSelectedSingleRetailerId] = useState<string | null>(null);
  const [singleBodyText, setSingleBodyText] = useState("");
  const [singleFooterText, setSingleFooterText] = useState("Tap 'View item' for details");

  // Multi Product Selection (up to 30 items)
  const [selectedMultiRetailerIds, setSelectedMultiRetailerIds] = useState<string[]>([]);
  const [sectionTitle, setSectionTitle] = useState("Featured Products");
  const [multiHeaderText, setMultiHeaderText] = useState("Product Recommendations");
  const [multiBodyText, setMultiBodyText] = useState("Here are some recommended items from our catalog:");
  const [multiFooterText, setMultiFooterText] = useState("Select an item to view details");

  // Dispatch state
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Fetch catalogs on open
  useEffect(() => {
    if (!isOpen) {
      setSelectedSingleRetailerId(null);
      setSelectedMultiRetailerIds([]);
      setError(null);
      return;
    }

    async function fetchCatalogs() {
      setLoadingCatalogs(true);
      setError(null);
      try {
        const res = await fetch("/api/catalogs");
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error || "Failed to load catalogs");
        }

        const catList: MetaCatalog[] = data.catalogs || [];
        setCatalogs(catList);

        const activeId = data.selectedCatalogId || (catList[0]?.id ?? null);
        setActiveCatalogId(activeId);
        setSelectedCatalogId(activeId);
      } catch (err: any) {
        setError(err.message || "Failed to fetch catalogs from Meta");
      } finally {
        setLoadingCatalogs(false);
      }
    }

    fetchCatalogs();
  }, [isOpen]);

  // Fetch products when selected catalog changes
  useEffect(() => {
    if (!isOpen || !selectedCatalogId) {
      setProducts([]);
      return;
    }

    async function fetchProducts() {
      setLoadingProducts(true);
      setError(null);
      try {
        const res = await fetch(`/api/catalogs/${selectedCatalogId}/products`);
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error || "Failed to load products for catalog");
        }
        setProducts(data.products || []);
      } catch (err: any) {
        setError(err.message || "Failed to fetch catalog products");
      } finally {
        setLoadingProducts(false);
      }
    }

    fetchProducts();
  }, [isOpen, selectedCatalogId]);

  // Filter products by search query
  const filteredProducts = useMemo(() => {
    if (!search.trim()) return products;
    const q = search.toLowerCase().trim();
    return products.filter((p) => {
      return (
        p.retailer_id.toLowerCase().includes(q) ||
        p.name.toLowerCase().includes(q) ||
        p.brand?.toLowerCase().includes(q) ||
        p.category?.toLowerCase().includes(q)
      );
    });
  }, [products, search]);

  // Selected single product object
  const selectedSingleProduct = useMemo(() => {
    return products.find((p) => p.retailer_id === selectedSingleRetailerId) || null;
  }, [products, selectedSingleRetailerId]);

  // Set default body text when a single product is selected
  useEffect(() => {
    if (selectedSingleProduct) {
      setSingleBodyText(
        `Here is the ${selectedSingleProduct.name} you were asking about:`
      );
    }
  }, [selectedSingleProduct]);

  if (!isOpen) return null;

  // Toggle multi-selection item
  const handleToggleMultiProduct = (retailerId: string) => {
    setSelectedMultiRetailerIds((prev) => {
      if (prev.includes(retailerId)) {
        return prev.filter((id) => id !== retailerId);
      }
      if (prev.length >= 30) {
        setError("WhatsApp limits Multi-Product Messages (MPM) to at most 30 items.");
        return prev;
      }
      setError(null);
      return [...prev, retailerId];
    });
  };

  // Submit Interactive Message
  const handleSend = async () => {
    if (!selectedCatalogId) {
      setError("Please select a catalog.");
      return;
    }

    setIsSending(true);
    setError(null);

    try {
      if (mode === "single") {
        if (!selectedSingleRetailerId || !selectedSingleProduct) {
          throw new Error("Please select an approved product to send.");
        }
        if (!singleBodyText.trim()) {
          throw new Error("Message body text is required.");
        }

        const interactivePayload = buildSingleProductMessage(
          selectedCatalogId,
          selectedSingleProduct.retailer_id,
          singleBodyText.trim(),
          singleFooterText.trim() || undefined
        );

        await onSendProductMessage(
          interactivePayload,
          `[Product: ${selectedSingleProduct.name}]`
        );
      } else {
        // Multi-Product Message
        if (selectedMultiRetailerIds.length === 0) {
          throw new Error("Please select at least 1 approved product for the list.");
        }
        if (selectedMultiRetailerIds.length > 30) {
          throw new Error("WhatsApp limits Multi-Product Messages to at most 30 items.");
        }
        if (!multiHeaderText.trim()) {
          throw new Error("Header text is required for Multi-Product Messages.");
        }
        if (!multiBodyText.trim()) {
          throw new Error("Body text is required for Multi-Product Messages.");
        }

        const sections = [
          {
            title: sectionTitle.trim() || "Featured Products",
            product_items: selectedMultiRetailerIds.map((id) => ({
              product_retailer_id: id,
            })),
          },
        ];

        const interactivePayload = buildMultiProductMessage(
          selectedCatalogId,
          multiHeaderText.trim(),
          multiBodyText.trim(),
          sections,
          multiFooterText.trim() || undefined
        );

        await onSendProductMessage(
          interactivePayload,
          `[Catalog: ${selectedMultiRetailerIds.length} Products]`
        );
      }

      onClose();
    } catch (err: any) {
      setError(err.message || "Failed to send product message to customer");
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <ShoppingBagIcon className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Share WhatsApp Catalog Products
              </h2>
              <p className="text-xs text-slate-500">
                Dispatch rich interactive Product Cards or Product Lists to{" "}
                <span className="font-semibold text-slate-700">
                  {customerName || "Customer"}
                </span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <XMarkIcon className="w-5 h-5" />
          </button>
        </div>

        {/* Catalog Selector & Mode Tabs Bar */}
        <div className="px-6 py-3 border-b border-slate-100 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          {/* Catalog Picker */}
          <div className="flex items-center gap-2">
            <label className="text-xs font-semibold text-slate-700 whitespace-nowrap">
              Storefront Catalog:
            </label>
            <select
              value={selectedCatalogId || ""}
              onChange={(e) => setSelectedCatalogId(e.target.value)}
              disabled={loadingCatalogs || catalogs.length === 0}
              className="text-xs px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-[#008069]/20 focus:border-[#008069] font-medium"
            >
              {catalogs.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} {c.id === activeCatalogId ? "(Active Storefront)" : ""}
                </option>
              ))}
            </select>
          </div>

          {/* Mode Switcher */}
          <div className="flex items-center rounded-xl bg-slate-100 p-1 text-xs">
            <button
              type="button"
              onClick={() => setMode("single")}
              className={`px-3 py-1 rounded-lg font-semibold transition-colors cursor-pointer ${
                mode === "single"
                  ? "bg-white text-[#008069] shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Single Product (SPM)
            </button>
            <button
              type="button"
              onClick={() => setMode("multi")}
              className={`px-3 py-1 rounded-lg font-semibold transition-colors cursor-pointer ${
                mode === "multi"
                  ? "bg-white text-[#008069] shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Multi-Product List (MPM)
            </button>
          </div>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="mx-6 mt-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2 shrink-0">
            <ExclamationTriangleIcon className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
        )}

        {/* Modal Main Content: Split Grid (Left: Product Picker, Right: Message Configuration) */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-100">
          {/* Left Column: Product Grid & Search (7 Cols) */}
          <div className="lg:col-span-7 p-5 flex flex-col min-h-0 space-y-3">
            {/* Search Bar */}
            <div className="relative">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search products by SKU, title, brand..."
                className="w-full pl-9 pr-4 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 text-slate-900 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-[#008069]/20 focus:border-[#008069]"
              />
              <SearchIcon className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            </div>

            {/* Compliance Notice */}
            <div className="text-[11px] text-slate-500 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200/60 flex items-center justify-between">
              <span>Only Meta-approved products can be dispatched in chats.</span>
              <span className="font-semibold text-[#008069]">
                {products.filter((p) => (p.review_status || "approved") === "approved").length} Approved
              </span>
            </div>

            {/* Products List */}
            <div className="flex-1 overflow-y-auto space-y-2 pr-1 max-h-[380px]">
              {loadingProducts ? (
                <div className="p-8 text-center space-y-2">
                  <SpinnerIcon className="w-6 h-6 animate-spin text-[#008069] mx-auto" />
                  <p className="text-xs text-slate-500">Loading catalog items...</p>
                </div>
              ) : filteredProducts.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500 space-y-1">
                  <p className="font-semibold">No products found</p>
                  <p className="text-[11px]">
                    {search ? "No items matched your search query." : "This catalog does not contain any products yet."}
                  </p>
                </div>
              ) : (
                filteredProducts.map((p) => {
                  const isApproved = (p.review_status || "approved").toLowerCase() === "approved";
                  const isPending = (p.review_status || "").toLowerCase() === "pending";
                  const isRejected = (p.review_status || "").toLowerCase() === "rejected";

                  const isSingleSelected = selectedSingleRetailerId === p.retailer_id;
                  const isMultiSelected = selectedMultiRetailerIds.includes(p.retailer_id);

                  return (
                    <div
                      key={p.id || p.retailer_id}
                      onClick={() => {
                        if (!isApproved) return;
                        if (mode === "single") {
                          setSelectedSingleRetailerId(p.retailer_id);
                        } else {
                          handleToggleMultiProduct(p.retailer_id);
                        }
                      }}
                      className={`flex items-center gap-3 p-3 rounded-xl border transition-all cursor-pointer ${
                        !isApproved
                          ? "opacity-50 bg-slate-50 border-dashed border-slate-200 cursor-not-allowed"
                          : mode === "single" && isSingleSelected
                          ? "bg-emerald-50/70 border-[#008069] ring-2 ring-[#008069]/20"
                          : mode === "multi" && isMultiSelected
                          ? "bg-emerald-50/70 border-[#008069] ring-2 ring-[#008069]/20"
                          : "bg-white border-slate-200 hover:border-emerald-300 hover:bg-slate-50/50"
                      }`}
                    >
                      {/* Selection Control */}
                      <div className="shrink-0">
                        {mode === "single" ? (
                          <div
                            className={`w-4 h-4 rounded-full border flex items-center justify-center transition-colors ${
                              isSingleSelected
                                ? "border-[#008069] bg-[#008069] text-white"
                                : "border-slate-300"
                            }`}
                          >
                            {isSingleSelected && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                          </div>
                        ) : (
                          <div
                            className={`w-4 h-4 rounded-md border flex items-center justify-center transition-colors ${
                              isMultiSelected
                                ? "border-[#008069] bg-[#008069] text-white"
                                : "border-slate-300"
                            }`}
                          >
                            {isMultiSelected && <CheckIcon className="w-3 h-3 text-white" />}
                          </div>
                        )}
                      </div>

                      {/* Thumbnail */}
                      <img
                        src={p.image_url || "/placeholder-image.png"}
                        alt={p.name}
                        className="w-11 h-11 rounded-lg object-cover bg-slate-100 border border-slate-200 shrink-0"
                        onError={(e) => {
                          (e.target as HTMLImageElement).src =
                            "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='44' height='44' viewBox='0 0 24 24' fill='none' stroke='%23888' stroke-width='2'%3E%3Crect x='3' y='3' width='18' height='18' rx='2' ry='2'/%3E%3Ccircle cx='8.5' cy='8.5' r='1.5'/%3E%3Cpolyline points='21 15 16 10 5 21'/%3E%3C/svg%3E";
                        }}
                      />

                      {/* Product Details */}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-bold text-slate-900 truncate">
                            {p.name}
                          </p>
                          <span className="text-xs font-bold text-[#008069] shrink-0">
                            {p.price || "—"}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-[10px] text-slate-500 mt-0.5">
                          <span className="font-mono bg-slate-100 text-slate-600 px-1 py-0.2 rounded-sm">
                            {p.retailer_id}
                          </span>
                          {p.brand && <span>• {p.brand}</span>}
                          {p.availability && (
                            <span className="capitalize">• {p.availability}</span>
                          )}
                        </div>
                      </div>

                      {/* Policy Review Status Tag */}
                      <div className="shrink-0 text-right">
                        {isApproved ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/60">
                            Approved
                          </span>
                        ) : isPending ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200/60">
                            Reviewing
                          </span>
                        ) : isRejected ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-200/60">
                            Rejected
                          </span>
                        ) : null}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Column: Message Payload Configuration (5 Cols) */}
          <div className="lg:col-span-5 p-5 bg-slate-50/70 flex flex-col justify-between space-y-4">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  {mode === "single" ? "Product Card Message (SPM)" : "Product List Message (MPM)"}
                </h3>
                {mode === "multi" && (
                  <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800">
                    {selectedMultiRetailerIds.length} / 30 Selected
                  </span>
                )}
              </div>

              {mode === "single" ? (
                /* Single Product Config */
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Body Message Text <span className="text-rose-500">*</span>
                    </label>
                    <textarea
                      rows={3}
                      value={singleBodyText}
                      onChange={(e) => setSingleBodyText(e.target.value)}
                      placeholder="e.g. Here is the product you asked about:"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-[#008069]/20 focus:border-[#008069] resize-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Footer Text (Optional)
                    </label>
                    <input
                      type="text"
                      value={singleFooterText}
                      onChange={(e) => setSingleFooterText(e.target.value)}
                      placeholder="e.g. Tap 'View item' for details"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-[#008069]/20 focus:border-[#008069]"
                    />
                  </div>

                  {/* Card Preview */}
                  {selectedSingleProduct ? (
                    <div className="p-3 bg-white rounded-xl border border-slate-200 space-y-2 shadow-2xs">
                      <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                        Interactive Bubble Preview
                      </div>
                      <div className="flex items-center gap-2.5">
                        <img
                          src={selectedSingleProduct.image_url || "/placeholder-image.png"}
                          alt={selectedSingleProduct.name}
                          className="w-10 h-10 rounded-lg object-cover bg-slate-100"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold text-slate-900 truncate">
                            {selectedSingleProduct.name}
                          </div>
                          <div className="text-[11px] font-semibold text-[#008069]">
                            {selectedSingleProduct.price}
                          </div>
                        </div>
                      </div>
                      <div className="py-1 rounded-md bg-slate-100 text-center text-[11px] font-semibold text-[#008069]">
                        View item
                      </div>
                    </div>
                  ) : (
                    <div className="p-4 rounded-xl border border-dashed border-slate-300 text-center text-xs text-slate-400">
                      Select a product from the list on the left to preview card.
                    </div>
                  )}
                </div>
              ) : (
                /* Multi Product Config */
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Header Text <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      maxLength={60}
                      value={multiHeaderText}
                      onChange={(e) => setMultiHeaderText(e.target.value)}
                      placeholder="e.g. Featured Products"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-[#008069]/20 focus:border-[#008069]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Body Text <span className="text-rose-500">*</span>
                    </label>
                    <textarea
                      rows={2}
                      maxLength={1024}
                      value={multiBodyText}
                      onChange={(e) => setMultiBodyText(e.target.value)}
                      placeholder="e.g. Explore our recommended items:"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-[#008069]/20 focus:border-[#008069] resize-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Section Title
                    </label>
                    <input
                      type="text"
                      value={sectionTitle}
                      onChange={(e) => setSectionTitle(e.target.value)}
                      placeholder="e.g. Recommended Items"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-[#008069]/20 focus:border-[#008069]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Footer Text (Optional)
                    </label>
                    <input
                      type="text"
                      value={multiFooterText}
                      onChange={(e) => setMultiFooterText(e.target.value)}
                      placeholder="e.g. Tap to view catalog list"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-[#008069]/20 focus:border-[#008069]"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Modal Actions */}
            <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2.5 shrink-0">
              <button
                type="button"
                onClick={onClose}
                disabled={isSending}
                className="px-4 py-2 text-xs font-semibold rounded-xl text-slate-600 hover:bg-slate-200/60 transition-colors cursor-pointer"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleSend}
                disabled={
                  isSending ||
                  (mode === "single" && !selectedSingleRetailerId) ||
                  (mode === "multi" && selectedMultiRetailerIds.length === 0)
                }
                className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold rounded-xl bg-[#008069] hover:bg-[#006e5a] text-white shadow-2xs disabled:opacity-50 transition-colors cursor-pointer"
              >
                {isSending ? (
                  <>
                    <SpinnerIcon className="w-4 h-4 text-white" />
                    <span>Sending to WhatsApp...</span>
                  </>
                ) : mode === "single" ? (
                  <span>Send Product Message</span>
                ) : (
                  <span>Send Product List ({selectedMultiRetailerIds.length})</span>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
