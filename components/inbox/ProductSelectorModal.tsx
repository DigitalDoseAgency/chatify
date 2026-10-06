"use client";

import React, { useState, useEffect, useMemo } from "react";
import { ConversationItemData } from "./types";
import { ShoppingBagIcon, XMarkIcon, SpinnerIcon } from "./icons";

interface ProductSelectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  conversation?: ConversationItemData;
  onMessageSent?: () => void;
}

interface Catalog {
  id: string;
  name: string;
  vertical?: string;
  product_count?: number;
  is_connected?: boolean;
}

interface Product {
  id: string;
  retailer_id: string;
  name: string;
  description?: string;
  price: string;
  currency: string;
  availability: string;
  image_url?: string;
  url?: string;
}

export const ProductSelectorModal: React.FC<ProductSelectorModalProps> = ({
  isOpen,
  onClose,
  conversation,
  onMessageSent,
}) => {
  const [mode, setMode] = useState<"product" | "product_list" | "catalog_message">("product");
  const [catalogs, setCatalogs] = useState<Catalog[]>([]);
  const [selectedCatalogId, setSelectedCatalogId] = useState<string>("");
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  // Single Product fields
  const [selectedProductId, setSelectedProductId] = useState<string>("");
  const [spmBodyText, setSpmBodyText] = useState("Check out this product from our catalog:");
  const [spmFooterText, setSpmFooterText] = useState("");

  // Multi-Product fields
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [mpmHeaderText, setMpmHeaderText] = useState("Our Products");
  const [mpmBodyText, setMpmBodyText] = useState("Browse our collection below:");
  const [mpmFooterText, setMpmFooterText] = useState("");
  const [mpmSectionTitle, setMpmSectionTitle] = useState("Featured Items");

  // Catalog Storefront fields
  const [catBodyText, setCatBodyText] = useState("Explore our complete product catalog and start shopping:");
  const [catFooterText, setCatFooterText] = useState("");
  const [thumbnailRetailerId, setThumbnailRetailerId] = useState<string>("");

  // Load catalogs on open
  useEffect(() => {
    if (!isOpen) return;

    let mounted = true;
    async function loadCatalogs() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch("/api/catalogs");
        const json = await res.json();
        if (!mounted) return;

        if (json.success && Array.isArray(json.catalogs)) {
          setCatalogs(json.catalogs);
          // Auto-select connected or first catalog
          const connected = json.catalogs.find((c: Catalog) => c.is_connected);
          const initialId = connected ? connected.id : json.catalogs[0]?.id || "";
          setSelectedCatalogId(initialId);
        } else {
          setError(json.error || "No product catalogs available. Please link a catalog first.");
        }
      } catch (err: any) {
        if (mounted) setError(err.message || "Failed to load catalogs");
      } finally {
        if (mounted) setLoading(false);
      }
    }

    loadCatalogs();

    return () => {
      mounted = false;
    };
  }, [isOpen]);

  // Load products when active catalog changes
  useEffect(() => {
    if (!isOpen || !selectedCatalogId) return;

    let mounted = true;
    async function loadProducts() {
      setLoadingProducts(true);
      setError(null);
      try {
        const res = await fetch(`/api/catalogs/${selectedCatalogId}/products`);
        const json = await res.json();
        if (!mounted) return;

        if (json.success && Array.isArray(json.products)) {
          setProducts(json.products);
          // Reset selection if not in loaded list
          if (json.products.length > 0) {
            setSelectedProductId((prev) =>
              json.products.some((p: Product) => p.retailer_id === prev)
                ? prev
                : json.products[0].retailer_id
            );
          }
        } else {
          setProducts([]);
        }
      } catch (err: any) {
        if (mounted) console.warn("Failed to load products:", err);
      } finally {
        if (mounted) setLoadingProducts(false);
      }
    }

    loadProducts();

    return () => {
      mounted = false;
    };
  }, [isOpen, selectedCatalogId]);

  // Filtered products by search
  const filteredProducts = useMemo(() => {
    if (!search.trim()) return products;
    const q = search.toLowerCase();
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.retailer_id.toLowerCase().includes(q) ||
        (p.description && p.description.toLowerCase().includes(q))
    );
  }, [products, search]);

  const toggleMultiSelectProduct = (retailerId: string) => {
    setSelectedProductIds((prev) => {
      if (prev.includes(retailerId)) {
        return prev.filter((id) => id !== retailerId);
      }
      if (prev.length >= 30) {
        alert("WhatsApp Multi-Product Messages can contain a maximum of 30 products.");
        return prev;
      }
      return [...prev, retailerId];
    });
  };

  const handleSend = async () => {
    if (!conversation?.id) {
      setError("No active conversation selected.");
      return;
    }
    if (!selectedCatalogId) {
      setError("Please select a catalog.");
      return;
    }

    setSending(true);
    setError(null);

    try {
      let payload: Record<string, any>;

      if (mode === "product") {
        if (!selectedProductId) {
          throw new Error("Please select a product to send.");
        }
        payload = {
          type: "product",
          catalogId: selectedCatalogId,
          productRetailerId: selectedProductId,
          bodyText: spmBodyText.trim() || "Check out this product:",
          footerText: spmFooterText.trim() || undefined,
        };
      } else if (mode === "product_list") {
        if (selectedProductIds.length === 0) {
          throw new Error("Please select at least 1 product (up to 30) for the Multi-Product list.");
        }
        if (selectedProductIds.length > 30) {
          throw new Error("Maximum of 30 products allowed in a Multi-Product Message.");
        }
        payload = {
          type: "product_list",
          catalogId: selectedCatalogId,
          headerText: mpmHeaderText.trim() || "Our Products",
          bodyText: mpmBodyText.trim() || "Check out these items:",
          footerText: mpmFooterText.trim() || undefined,
          sections: [
            {
              title: mpmSectionTitle.trim() || "Featured Items",
              product_items: selectedProductIds.map((id) => ({
                product_retailer_id: id,
              })),
            },
          ],
        };
      } else {
        // catalog_message
        payload = {
          type: "catalog_message",
          catalogId: selectedCatalogId,
          bodyText: catBodyText.trim() || "Explore our complete catalog:",
          footerText: catFooterText.trim() || undefined,
          thumbnailProductRetailerId: thumbnailRetailerId.trim() || undefined,
        };
      }

      const res = await fetch(`/api/conversations/${conversation.id}/messages/product`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || json.warning || "Failed to dispatch product message");
      }

      onMessageSent?.();
      onClose();
    } catch (err: any) {
      setError(err.message || "Failed to send product message");
    } finally {
      setSending(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="relative w-full max-w-2xl max-h-[90vh] bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200/80 bg-slate-50/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <ShoppingBagIcon className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Send WhatsApp Catalog Message
              </h2>
              <p className="text-xs text-slate-500">
                Share interactive items directly into this WhatsApp chat
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <XMarkIcon className="w-5 h-5" />
          </button>
        </div>

        {/* Catalog Selector Bar */}
        <div className="px-6 py-3 bg-slate-50/80 border-b border-slate-200/60 flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-700">Active Catalog:</span>
            {loading ? (
              <span className="text-slate-400">Loading catalogs...</span>
            ) : catalogs.length > 0 ? (
              <select
                value={selectedCatalogId}
                onChange={(e) => setSelectedCatalogId(e.target.value)}
                className="bg-white border border-slate-200 rounded-lg px-2.5 py-1 text-slate-800 font-medium focus:outline-none focus:ring-1 focus:ring-emerald-500"
              >
                {catalogs.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name || `Catalog ${c.id}`} {c.is_connected ? "(Active Linked)" : ""}
                  </option>
                ))}
              </select>
            ) : (
              <span className="text-rose-600 font-medium">No catalogs found</span>
            )}
          </div>

          <div className="text-slate-500">
            {products.length} {products.length === 1 ? "product" : "products"} synced
          </div>
        </div>

        {/* Message Type Tabs */}
        <div className="flex border-b border-slate-200 px-6 pt-2 bg-white">
          <button
            type="button"
            onClick={() => setMode("product")}
            className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              mode === "product"
                ? "border-emerald-600 text-emerald-700"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            Single Product (SPM)
          </button>
          <button
            type="button"
            onClick={() => setMode("product_list")}
            className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              mode === "product_list"
                ? "border-emerald-600 text-emerald-700"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            Multi-Product List (MPM)
          </button>
          <button
            type="button"
            onClick={() => setMode("catalog_message")}
            className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              mode === "catalog_message"
                ? "border-emerald-600 text-emerald-700"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            Storefront Catalog
          </button>
        </div>

        {/* Body Content Area */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 font-medium">
              {error}
            </div>
          )}

          {/* Mode 1: Single Product Message */}
          {mode === "product" && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Message Body
                </label>
                <textarea
                  rows={2}
                  value={spmBodyText}
                  onChange={(e) => setSpmBodyText(e.target.value)}
                  placeholder="e.g. Check out this item from our collection:"
                  className="w-full text-xs p-2.5 border border-slate-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Footer Text (Optional)
                </label>
                <input
                  type="text"
                  value={spmFooterText}
                  onChange={(e) => setSpmFooterText(e.target.value)}
                  placeholder="e.g. Tap View to order or view details"
                  className="w-full text-xs p-2.5 border border-slate-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>

              {/* Product Picker */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-semibold text-slate-700">
                    Select Product to Highlight
                  </label>
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search products..."
                    className="text-xs px-2.5 py-1 border border-slate-200 rounded-lg w-48 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                </div>

                {loadingProducts ? (
                  <div className="flex items-center justify-center p-8 text-xs text-slate-400">
                    <SpinnerIcon className="w-5 h-5 text-emerald-600 animate-spin mr-2" />
                    Loading catalog items...
                  </div>
                ) : filteredProducts.length === 0 ? (
                  <div className="p-8 text-center bg-slate-50 rounded-xl border border-dashed border-slate-200 text-xs text-slate-500">
                    No products found in this catalog.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-56 overflow-y-auto p-1">
                    {filteredProducts.map((p) => {
                      const isSelected = selectedProductId === p.retailer_id;
                      return (
                        <div
                          key={p.id || p.retailer_id}
                          onClick={() => setSelectedProductId(p.retailer_id)}
                          className={`flex items-center gap-3 p-2.5 rounded-xl border cursor-pointer transition-all ${
                            isSelected
                              ? "border-emerald-500 bg-emerald-50/50 shadow-xs"
                              : "border-slate-200 hover:border-slate-300 bg-white"
                          }`}
                        >
                          {p.image_url ? (
                            <img
                              src={p.image_url}
                              alt={p.name}
                              className="w-12 h-12 rounded-lg object-cover bg-slate-100 shrink-0"
                            />
                          ) : (
                            <div className="w-12 h-12 rounded-lg bg-slate-100 flex items-center justify-center text-slate-400 text-xs font-bold shrink-0">
                              IMG
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <h4 className="text-xs font-semibold text-slate-900 truncate">
                              {p.name}
                            </h4>
                            <p className="text-[11px] text-slate-500 truncate">
                              ID: {p.retailer_id}
                            </p>
                            <p className="text-xs font-bold text-emerald-700">
                              {p.currency} {p.price}
                            </p>
                          </div>
                          <div
                            className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                              isSelected
                                ? "border-emerald-600 bg-emerald-600 text-white"
                                : "border-slate-300"
                            }`}
                          >
                            {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Mode 2: Multi-Product List */}
          {mode === "product_list" && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Header Title
                  </label>
                  <input
                    type="text"
                    value={mpmHeaderText}
                    onChange={(e) => setMpmHeaderText(e.target.value)}
                    placeholder="e.g. Featured Products"
                    className="w-full text-xs p-2.5 border border-slate-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Section Name
                  </label>
                  <input
                    type="text"
                    value={mpmSectionTitle}
                    onChange={(e) => setMpmSectionTitle(e.target.value)}
                    placeholder="e.g. Best Sellers"
                    className="w-full text-xs p-2.5 border border-slate-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Message Body
                </label>
                <textarea
                  rows={2}
                  value={mpmBodyText}
                  onChange={(e) => setMpmBodyText(e.target.value)}
                  placeholder="e.g. Explore our top curated items below:"
                  className="w-full text-xs p-2.5 border border-slate-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Footer Text (Optional)
                </label>
                <input
                  type="text"
                  value={mpmFooterText}
                  onChange={(e) => setMpmFooterText(e.target.value)}
                  placeholder="e.g. Fast shipping on all orders"
                  className="w-full text-xs p-2.5 border border-slate-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>

              {/* Multi-Product Picker */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <label className="text-xs font-semibold text-slate-700">
                      Select Products (up to 30)
                    </label>
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold">
                      {selectedProductIds.length} / 30 selected
                    </span>
                  </div>
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search products..."
                    className="text-xs px-2.5 py-1 border border-slate-200 rounded-lg w-48 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                </div>

                {loadingProducts ? (
                  <div className="flex items-center justify-center p-8 text-xs text-slate-400">
                    <SpinnerIcon className="w-5 h-5 text-emerald-600 animate-spin mr-2" />
                    Loading catalog items...
                  </div>
                ) : filteredProducts.length === 0 ? (
                  <div className="p-8 text-center bg-slate-50 rounded-xl border border-dashed border-slate-200 text-xs text-slate-500">
                    No products found in this catalog.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-56 overflow-y-auto p-1">
                    {filteredProducts.map((p) => {
                      const isSelected = selectedProductIds.includes(p.retailer_id);
                      return (
                        <div
                          key={p.id || p.retailer_id}
                          onClick={() => toggleMultiSelectProduct(p.retailer_id)}
                          className={`flex items-center gap-3 p-2.5 rounded-xl border cursor-pointer transition-all ${
                            isSelected
                              ? "border-emerald-500 bg-emerald-50/50 shadow-xs"
                              : "border-slate-200 hover:border-slate-300 bg-white"
                          }`}
                        >
                          {p.image_url ? (
                            <img
                              src={p.image_url}
                              alt={p.name}
                              className="w-12 h-12 rounded-lg object-cover bg-slate-100 shrink-0"
                            />
                          ) : (
                            <div className="w-12 h-12 rounded-lg bg-slate-100 flex items-center justify-center text-slate-400 text-xs font-bold shrink-0">
                              IMG
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <h4 className="text-xs font-semibold text-slate-900 truncate">
                              {p.name}
                            </h4>
                            <p className="text-[11px] text-slate-500 truncate">
                              ID: {p.retailer_id}
                            </p>
                            <p className="text-xs font-bold text-emerald-700">
                              {p.currency} {p.price}
                            </p>
                          </div>
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => {}}
                            className="w-4 h-4 text-emerald-600 rounded-sm border-slate-300 focus:ring-emerald-500"
                          />
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Mode 3: Storefront Catalog Message */}
          {mode === "catalog_message" && (
            <div className="space-y-4">
              <div className="p-4 bg-emerald-50/70 border border-emerald-200 rounded-xl text-xs text-emerald-900 leading-relaxed">
                <p className="font-semibold mb-1">Full Storefront Experience</p>
                Sending a catalog storefront message displays an interactive &quot;View catalog&quot; button
                allowing the customer to explore all products directly inside WhatsApp.
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Message Body
                </label>
                <textarea
                  rows={3}
                  value={catBodyText}
                  onChange={(e) => setCatBodyText(e.target.value)}
                  placeholder="e.g. Welcome! Explore our entire collection and shop directly within WhatsApp:"
                  className="w-full text-xs p-2.5 border border-slate-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Footer Text (Optional)
                </label>
                <input
                  type="text"
                  value={catFooterText}
                  onChange={(e) => setCatFooterText(e.target.value)}
                  placeholder="e.g. Tap View Catalog to browse"
                  className="w-full text-xs p-2.5 border border-slate-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Optional Thumbnail Product
                </label>
                <select
                  value={thumbnailRetailerId}
                  onChange={(e) => setThumbnailRetailerId(e.target.value)}
                  className="w-full text-xs p-2.5 border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-1 focus:ring-emerald-500 font-medium"
                >
                  <option value="">Default Catalog Cover (No item thumbnail)</option>
                  {products.map((p) => (
                    <option key={p.retailer_id} value={p.retailer_id}>
                      {p.name} ({p.retailer_id}) - {p.currency} {p.price}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-slate-200/80 bg-slate-50/50">
          <div className="text-xs text-slate-500">
            {mode === "product"
              ? selectedProductId
                ? `1 product selected`
                : "Select a product"
              : mode === "product_list"
              ? `${selectedProductIds.length} items chosen`
              : "Storefront catalog"}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={
                sending ||
                !selectedCatalogId ||
                (mode === "product" && !selectedProductId) ||
                (mode === "product_list" && selectedProductIds.length === 0)
              }
              onClick={handleSend}
              className="px-5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-xl transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
            >
              {sending ? (
                <>
                  <SpinnerIcon className="w-4 h-4 text-white animate-spin" />
                  <span>Sending...</span>
                </>
              ) : (
                <>
                  <ShoppingBagIcon className="w-4 h-4" />
                  <span>Send Product Message</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
