"use client";

import React, { useState, useEffect, useTransition } from "react";
import Link from "next/link";

interface CatalogItem {
  id: string;
  name: string;
  vertical?: string;
  productCount: number;
  isLinkedToWaba?: boolean;
}

interface ProductItem {
  id: string;
  catalogId: string;
  retailerId: string;
  name: string;
  description?: string | null;
  price: string;
  currency: string;
  imageUrl: string;
  url?: string | null;
  availability: string;
  condition: string;
  brand?: string | null;
  category?: string | null;
}

interface CatalogManagementViewProps {
  wabaId?: string | null;
  phoneNumberId?: string | null;
  initialCatalogs?: CatalogItem[];
  initialConnectedCatalogId?: string | null;
  initialCartEnabled?: boolean;
  initialCatalogVisible?: boolean;
}

export default function CatalogManagementView({
  wabaId,
  phoneNumberId,
  initialCatalogs = [],
  initialConnectedCatalogId = null,
  initialCartEnabled = false,
  initialCatalogVisible = false,
}: CatalogManagementViewProps) {
  const [catalogs, setCatalogs] = useState<CatalogItem[]>(initialCatalogs);
  const [connectedCatalogId, setConnectedCatalogId] = useState<string | null>(
    initialConnectedCatalogId
  );
  const [isCartEnabled, setIsCartEnabled] = useState(initialCartEnabled);
  const [isCatalogVisible, setIsCatalogVisible] = useState(initialCatalogVisible);
  const [isUpdatingSettings, setIsUpdatingSettings] = useState(false);

  // Products & Sync state
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [isLoadingProducts, setIsLoadingProducts] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [availabilityFilter, setAvailabilityFilter] = useState("all");

  // Connect Modal state
  const [isConnectModalOpen, setIsConnectModalOpen] = useState(false);
  const [selectedCatalogToConnect, setSelectedCatalogToConnect] = useState("");
  const [manualCatalogId, setManualCatalogId] = useState("");
  const [isConnecting, setIsConnecting] = useState(false);
  const [connectError, setConnectError] = useState<string | null>(null);

  // Add Product Modal state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isCreatingProduct, setIsCreatingProduct] = useState(false);
  const [createProductError, setCreateProductError] = useState<string | null>(null);
  const [addProductForm, setAddProductForm] = useState({
    retailerId: "",
    name: "",
    description: "",
    price: "",
    currency: "USD",
    imageUrl: "",
    url: "",
    availability: "in stock",
    condition: "new",
    brand: "",
    category: "",
  });

  // Toast / feedback message
  const [toastMessage, setToastMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const showToast = (text: string, type: "success" | "error" = "success") => {
    setToastMessage({ text, type });
    setTimeout(() => setToastMessage(null), 4000);
  };

  // Fetch catalogs & initial data
  const loadCatalogsAndSettings = async () => {
    try {
      const [catRes, setRes] = await Promise.all([
        fetch("/api/catalogs"),
        fetch("/api/commerce-settings"),
      ]);

      if (catRes.ok) {
        const catData = await catRes.json();
        if (catData.success) {
          setCatalogs(catData.catalogs || []);
          if (catData.connectedCatalogId) {
            setConnectedCatalogId(catData.connectedCatalogId);
          }
        }
      }

      if (setRes.ok) {
        const setData = await setRes.json();
        if (setData.success) {
          setIsCartEnabled(Boolean(setData.isCartEnabled));
          setIsCatalogVisible(Boolean(setData.isCatalogVisible));
        }
      }
    } catch (e) {
      console.error("Error loading catalogs and settings:", e);
    }
  };

  // Fetch cached products for the active catalog
  const loadProducts = async (catalogId: string, search?: string, availability?: string) => {
    setIsLoadingProducts(true);
    try {
      const params = new URLSearchParams();
      if (search && search.trim()) params.append("search", search.trim());
      if (availability && availability !== "all") params.append("availability", availability);

      const res = await fetch(`/api/catalogs/${encodeURIComponent(catalogId)}/products?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          setProducts(data.products || []);
        }
      }
    } catch (e) {
      console.error("Error fetching products:", e);
    } finally {
      setIsLoadingProducts(false);
    }
  };

  useEffect(() => {
    loadCatalogsAndSettings();
  }, []);

  useEffect(() => {
    if (connectedCatalogId) {
      loadProducts(connectedCatalogId, searchQuery, availabilityFilter);
    } else {
      setProducts([]);
    }
  }, [connectedCatalogId, availabilityFilter]);

  // Handle Search Debounce
  useEffect(() => {
    if (!connectedCatalogId) return;
    const timer = setTimeout(() => {
      loadProducts(connectedCatalogId, searchQuery, availabilityFilter);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Toggle Commerce Settings
  const handleToggleCommerce = async (key: "cart" | "visibility", value: boolean) => {
    setIsUpdatingSettings(true);
    const newCart = key === "cart" ? value : isCartEnabled;
    const newVisibility = key === "visibility" ? value : isCatalogVisible;

    try {
      const res = await fetch("/api/commerce-settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          isCartEnabled: newCart,
          isCatalogVisible: newVisibility,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setIsCartEnabled(data.isCartEnabled);
        setIsCatalogVisible(data.isCatalogVisible);
        showToast(
          key === "cart"
            ? `WhatsApp Shopping Cart is now ${data.isCartEnabled ? "enabled" : "disabled"}.`
            : `Catalog Storefront visibility is now ${data.isCatalogVisible ? "visible" : "hidden"}.`
        );
      } else {
        showToast(data.error || "Failed to update commerce settings on Meta.", "error");
      }
    } catch (err: any) {
      showToast(err.message || "Network error updating commerce settings", "error");
    } finally {
      setIsUpdatingSettings(false);
    }
  };

  // Sync products from Meta Graph API
  const handleSyncProducts = async () => {
    if (!connectedCatalogId) {
      showToast("Please link a product catalog to your WABA first.", "error");
      return;
    }

    setIsSyncing(true);
    try {
      const res = await fetch(`/api/catalogs/${encodeURIComponent(connectedCatalogId)}/sync`, {
        method: "POST",
      });
      const data = await res.json();

      if (res.ok && data.success) {
        showToast(`Synced ${data.syncedCount} products successfully from Meta.`);
        await loadProducts(connectedCatalogId, searchQuery, availabilityFilter);
        await loadCatalogsAndSettings();
      } else {
        showToast(data.error || "Failed to sync products from Meta.", "error");
      }
    } catch (err: any) {
      showToast(err.message || "Network error during product sync.", "error");
    } finally {
      setIsSyncing(false);
    }
  };

  // Connect catalog to WABA
  const handleConnectCatalog = async (catalogIdToLink: string, catalogName?: string) => {
    if (!catalogIdToLink || !catalogIdToLink.trim()) {
      setConnectError("Please choose or enter a valid Meta Catalog ID.");
      return;
    }

    setIsConnecting(true);
    setConnectError(null);

    try {
      const res = await fetch("/api/catalogs/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          catalogId: catalogIdToLink.trim(),
          name: catalogName || `Catalog ${catalogIdToLink.trim()}`,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setConnectedCatalogId(data.catalogId);
        setIsConnectModalOpen(false);
        showToast("Catalog connected successfully to WhatsApp Business Account!");
        await loadCatalogsAndSettings();
        await loadProducts(data.catalogId);
      } else {
        setConnectError(data.error || "Failed to link catalog to WABA.");
      }
    } catch (err: any) {
      setConnectError(err.message || "Network error connecting catalog.");
    } finally {
      setIsConnecting(false);
    }
  };

  // Disconnect catalog
  const handleDisconnectCatalog = async () => {
    if (!connectedCatalogId) return;
    if (!confirm("Are you sure you want to unlink this catalog from your WhatsApp Business Account?")) {
      return;
    }

    try {
      const res = await fetch("/api/catalogs/disconnect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ catalogId: connectedCatalogId }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setConnectedCatalogId(null);
        setProducts([]);
        showToast("Catalog unlinked from WhatsApp Business Account.");
        await loadCatalogsAndSettings();
      } else {
        showToast(data.error || "Failed to unlink catalog.", "error");
      }
    } catch (err: any) {
      showToast(err.message || "Network error unlinking catalog.", "error");
    }
  };

  // Create Product via Items Batch API
  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!connectedCatalogId) return;

    if (!addProductForm.retailerId.trim() || !addProductForm.name.trim() || !addProductForm.price.trim() || !addProductForm.imageUrl.trim()) {
      setCreateProductError("SKU / Retailer ID, Name, Price, and Image URL are required.");
      return;
    }

    setIsCreatingProduct(true);
    setCreateProductError(null);

    try {
      const res = await fetch(`/api/catalogs/${encodeURIComponent(connectedCatalogId)}/products`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(addProductForm),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        showToast("Product created successfully on Meta Catalog!");
        setIsAddModalOpen(false);
        setAddProductForm({
          retailerId: "",
          name: "",
          description: "",
          price: "",
          currency: "USD",
          imageUrl: "",
          url: "",
          availability: "in stock",
          condition: "new",
          brand: "",
          category: "",
        });
        await loadProducts(connectedCatalogId, searchQuery, availabilityFilter);
        await loadCatalogsAndSettings();
      } else {
        setCreateProductError(data.error || "Failed to create product via Meta API.");
      }
    } catch (err: any) {
      setCreateProductError(err.message || "Network error creating product.");
    } finally {
      setIsCreatingProduct(false);
    }
  };

  // Delete Product via Items Batch API
  const handleDeleteProduct = async (productId: string, productName: string) => {
    if (!connectedCatalogId) return;
    if (!confirm(`Are you sure you want to delete "${productName}" from your Meta Catalog?`)) {
      return;
    }

    try {
      const res = await fetch(
        `/api/catalogs/${encodeURIComponent(connectedCatalogId)}/products/${encodeURIComponent(productId)}`,
        { method: "DELETE" }
      );

      const data = await res.json();
      if (res.ok && data.success) {
        showToast("Product deleted from Meta Catalog.");
        await loadProducts(connectedCatalogId, searchQuery, availabilityFilter);
        await loadCatalogsAndSettings();
      } else {
        showToast(data.error || "Failed to delete product.", "error");
      }
    } catch (err: any) {
      showToast(err.message || "Network error deleting product.", "error");
    }
  };


  const connectedCatalog = catalogs.find((c) => c.id === connectedCatalogId);

  return (
    <div className="space-y-6">
      {/* Toast Alert */}
      {toastMessage && (
        <div
          className={`fixed bottom-6 right-6 z-50 flex items-center gap-3 px-4 py-3 rounded-xl shadow-lg border text-sm font-medium transition-all duration-300 animate-in fade-in slide-in-from-bottom-4 ${
            toastMessage.type === "success"
              ? "bg-emerald-950 text-emerald-200 border-emerald-800"
              : "bg-red-950 text-red-200 border-red-800"
          }`}
        >
          <span>{toastMessage.type === "success" ? "✓" : "⚠️"}</span>
          <span>{toastMessage.text}</span>
        </div>
      )}

      {/* Top Section: Catalog Connection Banner & Phone Commerce Settings */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Catalog Connection Status */}
        <div className="lg:col-span-2 rounded-2xl bg-white border border-slate-200 p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-4 mb-4">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="w-6 h-6"
                  >
                    <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
                    <path d="M3 6h18" />
                    <path d="M16 10a4 4 0 0 1-8 0" />
                  </svg>
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-slate-900">
                      {connectedCatalog ? connectedCatalog.name : "No Catalog Connected"}
                    </h3>
                    {connectedCatalog ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800">
                        Active WABA Storefront
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800">
                        Disconnected
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Meta Graph API v26.0 Commerce Catalog integration
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsConnectModalOpen(true)}
                  className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 transition shadow-xs"
                >
                  {connectedCatalog ? "Switch Catalog" : "Connect Catalog"}
                </button>
                {connectedCatalog && (
                  <button
                    type="button"
                    onClick={handleDisconnectCatalog}
                    className="px-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-red-600 transition"
                  >
                    Unlink
                  </button>
                )}
              </div>
            </div>

            {/* Catalog Info Badges */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs">
              <div>
                <span className="text-slate-400 block text-[10px] font-medium uppercase tracking-wider">
                  Catalog ID
                </span>
                <span className="font-mono font-semibold text-slate-700">
                  {connectedCatalogId || "None"}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px] font-medium uppercase tracking-wider">
                  Connected WABA ID
                </span>
                <span className="font-mono font-semibold text-slate-700">
                  {wabaId || "Not Connected"}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px] font-medium uppercase tracking-wider">
                  Total Products
                </span>
                <span className="font-bold text-slate-900">
                  {connectedCatalog ? connectedCatalog.productCount : 0} items
                </span>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>
              Directly synced with Meta Commerce Manager and WhatsApp Cloud API
            </span>
            <a
              href="https://business.facebook.com/commerce"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-emerald-600 hover:text-emerald-700"
            >
              <span>Open Commerce Manager</span>
              <span>↗</span>
            </a>
          </div>
        </div>

        {/* Right 1 Col: WhatsApp Phone Number Commerce Settings (Ticket 02) */}
        <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-sm font-bold text-slate-900">
                Phone Commerce Settings
              </h4>
              <span className="text-[10px] font-mono font-medium px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
                {phoneNumberId ? `ID: ${phoneNumberId.slice(-6)}` : "No Phone"}
              </span>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed mb-4">
              Toggle storefront visibility and shopping cart capabilities for your WhatsApp customers.
            </p>

            <div className="space-y-4">
              {/* Shopping Cart Toggle */}
              <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                <div>
                  <div className="text-xs font-semibold text-slate-800">
                    Shopping Cart
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Allows adding items to cart in chat
                  </div>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isCartEnabled}
                    disabled={isUpdatingSettings || !connectedCatalogId}
                    onChange={(e) => handleToggleCommerce("cart", e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-10 h-5.5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4.5 after:w-4.5 after:transition-all peer-checked:bg-emerald-600"></div>
                </label>
              </div>

              {/* Storefront Icon Toggle */}
              <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                <div>
                  <div className="text-xs font-semibold text-slate-800">
                    Storefront Visibility
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Show catalog icon on profile
                  </div>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isCatalogVisible}
                    disabled={isUpdatingSettings || !connectedCatalogId}
                    onChange={(e) => handleToggleCommerce("visibility", e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-10 h-5.5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4.5 after:w-4.5 after:transition-all peer-checked:bg-emerald-600"></div>
                </label>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 text-[11px] text-slate-400">
            Changes are committed immediately to Meta Graph API v26.0.
          </div>
        </div>
      </div>

      {/* Main Inventory Section (Ticket 03) */}
      <div className="rounded-2xl bg-white border border-slate-200 shadow-xs overflow-hidden">
        {/* Inventory Header Bar */}
        <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-50/50">
          <div>
            <h4 className="text-sm font-bold text-slate-900">
              Product Inventory
            </h4>
            <p className="text-xs text-slate-500 mt-0.5">
              Cached catalog items available to dispatch in Live Chat and Campaigns
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsAddModalOpen(true)}
              disabled={!connectedCatalogId}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 transition shadow-xs disabled:opacity-50"
            >
              <span>+</span>
              <span>Add Product</span>
            </button>
            <button
              type="button"
              onClick={handleSyncProducts}
              disabled={isSyncing || !connectedCatalogId}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 transition shadow-2xs disabled:opacity-50"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className={`w-3.5 h-3.5 text-emerald-600 ${isSyncing ? "animate-spin" : ""}`}
              >
                <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                <path d="M3 3v5h5" />
                <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
                <path d="M16 21h5v-5" />
              </svg>
              <span>{isSyncing ? "Syncing..." : "Sync from Meta"}</span>
            </button>
          </div>
        </div>

        {/* Filter Controls */}
        <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row items-center gap-3">
          <div className="relative flex-1 w-full">
            <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
              🔍
            </span>
            <input
              type="text"
              placeholder="Search products by title, SKU / Retailer ID, or brand..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-xs rounded-xl border border-slate-200 bg-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition"
            />
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <select
              value={availabilityFilter}
              onChange={(e) => setAvailabilityFilter(e.target.value)}
              className="px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
            >
              <option value="all">All Availability</option>
              <option value="in stock">In Stock</option>
              <option value="out of stock">Out of Stock</option>
              <option value="preorder">Pre-Order</option>
            </select>
          </div>
        </div>

        {/* Products Table */}
        <div className="overflow-x-auto">
          {isLoadingProducts ? (
            <div className="p-12 text-center text-slate-400 text-xs">
              <div className="animate-spin inline-block w-6 h-6 border-2 border-emerald-600 border-t-transparent rounded-full mb-2"></div>
              <p>Loading inventory items...</p>
            </div>
          ) : products.length === 0 ? (
            <div className="p-12 text-center">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3 text-xl">
                📦
              </div>
              <h5 className="text-sm font-bold text-slate-800">No products found</h5>
              <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1">
                {connectedCatalogId
                  ? "Click 'Sync from Meta' to import products from your connected Meta Catalog into the portal."
                  : "Connect a product catalog above to start viewing your inventory."}
              </p>
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/80 text-slate-500 border-b border-slate-100 font-semibold">
                <tr>
                  <th className="py-3 px-4">Product</th>
                  <th className="py-3 px-4">SKU / Retailer ID</th>
                  <th className="py-3 px-4">Price</th>
                  <th className="py-3 px-4">Stock Status</th>
                  <th className="py-3 px-4">Condition</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {products.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/60 transition">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        {item.imageUrl ? (
                          <img
                            src={item.imageUrl}
                            alt={item.name}
                            className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0 bg-slate-50"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-lg bg-slate-100 text-slate-400 flex items-center justify-center border border-slate-200 shrink-0">
                            🖼️
                          </div>
                        )}
                        <div>
                          <div className="font-semibold text-slate-900 line-clamp-1">
                            {item.name}
                          </div>
                          {item.brand && (
                            <div className="text-[11px] text-slate-400">
                              {item.brand}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-600">
                      {item.retailerId}
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-900">
                      {item.currency} {Number(item.price).toFixed(2)}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          item.availability === "in stock"
                            ? "bg-emerald-100 text-emerald-800"
                            : item.availability === "out of stock"
                            ? "bg-red-100 text-red-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {item.availability}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-500 capitalize">
                      {item.condition}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {item.url ? (
                          <a
                            href={item.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-emerald-600 hover:text-emerald-700 font-semibold inline-flex items-center gap-1"
                          >
                            <span>View</span>
                            <span>↗</span>
                          </a>
                        ) : (
                          <span className="text-slate-400 text-[11px]">No Link</span>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeleteProduct(item.id, item.name)}
                          className="p-1 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 transition"
                          title="Delete Product"
                        >
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            viewBox="0 0 20 20"
                            fill="currentColor"
                            className="w-3.5 h-3.5"
                          >
                            <path
                              fillRule="evenodd"
                              d="M8.75 1A2.75 2.75 0 006 3.75v.443c-.795.077-1.584.176-2.365.298a.75.75 0 10.23 1.482l.149-.022.841 10.518A2.75 2.75 0 007.596 19h4.807a2.75 2.75 0 002.742-2.53l.841-10.52.149.023a.75.75 0 00.23-1.482A41.03 41.03 0 0014 4.193V3.75A2.75 2.75 0 0011.25 1h-2.5zM10 4c.84 0 1.673.025 2.5.075V3.75c0-.69-.56-1.25-1.25-1.25h-2.5c-.69 0-1.25.56-1.25 1.25v.325C8.327 4.025 9.16 4 10 4zM8.58 7.72a.75.75 0 00-1.5.06l.3 7.5a.75.75 0 101.5-.06l-.3-7.5zm4.34.06a.75.75 0 10-1.5-.06l-.3 7.5a.75.75 0 101.5.06l.3-7.5z"
                              clipRule="evenodd"
                            />
                          </svg>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Connect Catalog Modal */}
      {isConnectModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xl max-w-md w-full animate-in fade-in zoom-in-95 duration-150">
            <h3 className="text-base font-bold text-slate-900 mb-1">
              Link Catalog to WhatsApp
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Select an existing catalog owned by your Meta Business Manager or enter a specific Catalog ID.
            </p>

            {connectError && (
              <div className="p-3 mb-4 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
                {connectError}
              </div>
            )}

            {catalogs.length > 0 ? (
              <div className="space-y-3 mb-4">
                <label className="text-xs font-semibold text-slate-700 block">
                  Select Owned Catalog
                </label>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {catalogs.map((cat) => (
                    <div
                      key={cat.id}
                      onClick={() => {
                        setSelectedCatalogToConnect(cat.id);
                        setManualCatalogId(cat.id);
                      }}
                      className={`p-3 rounded-xl border text-xs cursor-pointer transition ${
                        selectedCatalogToConnect === cat.id
                          ? "border-emerald-600 bg-emerald-50/50"
                          : "border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      <div className="font-semibold text-slate-900">{cat.name}</div>
                      <div className="text-slate-500 text-[11px] font-mono mt-0.5">
                        ID: {cat.id} • {cat.productCount} items
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="space-y-1 mb-6">
              <label className="text-xs font-semibold text-slate-700 block">
                Or Enter Catalog ID
              </label>
              <input
                type="text"
                placeholder="e.g. 987654321012345"
                value={manualCatalogId}
                onChange={(e) => setManualCatalogId(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
              />
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setIsConnectModalOpen(false);
                  setConnectError(null);
                }}
                className="px-4 py-2 text-xs font-semibold rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isConnecting || (!selectedCatalogToConnect && !manualCatalogId.trim())}
                onClick={() =>
                  handleConnectCatalog(
                    manualCatalogId || selectedCatalogToConnect,
                    catalogs.find((c) => c.id === (manualCatalogId || selectedCatalogToConnect))?.name
                  )
                }
                className="px-4 py-2 text-xs font-semibold rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 transition disabled:opacity-50 shadow-xs"
              >
                {isConnecting ? "Linking..." : "Confirm & Connect"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Product Modal (Ticket 04) */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xl max-w-lg w-full animate-in fade-in zoom-in-95 duration-150 max-h-[90vh] overflow-y-auto">
            <h3 className="text-base font-bold text-slate-900 mb-1">
              Add Product to Meta Catalog
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Dispatches product creation to Meta's mandated Graph API v26.0 Items Batch API.
            </p>

            {createProductError && (
              <div className="p-3 mb-4 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
                {createProductError}
              </div>
            )}

            <form onSubmit={handleCreateProduct} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    SKU / Retailer ID *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. SKU-SHIRT-001"
                    value={addProductForm.retailerId}
                    onChange={(e) =>
                      setAddProductForm({ ...addProductForm, retailerId: e.target.value })
                    }
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Product Title *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Classic Linen Shirt"
                    value={addProductForm.name}
                    onChange={(e) =>
                      setAddProductForm({ ...addProductForm, name: e.target.value })
                    }
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Price *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    placeholder="49.99"
                    value={addProductForm.price}
                    onChange={(e) =>
                      setAddProductForm({ ...addProductForm, price: e.target.value })
                    }
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Currency
                  </label>
                  <select
                    value={addProductForm.currency}
                    onChange={(e) =>
                      setAddProductForm({ ...addProductForm, currency: e.target.value })
                    }
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                  >
                    <option value="USD">USD</option>
                    <option value="INR">INR</option>
                    <option value="EUR">EUR</option>
                    <option value="GBP">GBP</option>
                    <option value="AED">AED</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Availability
                  </label>
                  <select
                    value={addProductForm.availability}
                    onChange={(e) =>
                      setAddProductForm({ ...addProductForm, availability: e.target.value })
                    }
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                  >
                    <option value="in stock">In Stock</option>
                    <option value="out of stock">Out of Stock</option>
                    <option value="preorder">Pre-Order</option>
                    <option value="available for order">Available for Order</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Condition
                  </label>
                  <select
                    value={addProductForm.condition}
                    onChange={(e) =>
                      setAddProductForm({ ...addProductForm, condition: e.target.value })
                    }
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                  >
                    <option value="new">New</option>
                    <option value="refurbished">Refurbished</option>
                    <option value="used">Used</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Product Image HTTPS URL *
                </label>
                <input
                  type="url"
                  required
                  placeholder="https://cdn.example.com/products/shirt-blue.jpg"
                  value={addProductForm.imageUrl}
                  onChange={(e) =>
                    setAddProductForm({ ...addProductForm, imageUrl: e.target.value })
                  }
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Website Product URL
                  </label>
                  <input
                    type="url"
                    placeholder="https://example.com/shop/shirt-01"
                    value={addProductForm.url}
                    onChange={(e) =>
                      setAddProductForm({ ...addProductForm, url: e.target.value })
                    }
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Brand (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Acme Apparel"
                    value={addProductForm.brand}
                    onChange={(e) =>
                      setAddProductForm({ ...addProductForm, brand: e.target.value })
                    }
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  placeholder="Short description of product features..."
                  value={addProductForm.description}
                  onChange={(e) =>
                    setAddProductForm({ ...addProductForm, description: e.target.value })
                  }
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setIsAddModalOpen(false);
                    setCreateProductError(null);
                  }}
                  className="px-4 py-2 text-xs font-semibold rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreatingProduct}
                  className="px-4 py-2 text-xs font-semibold rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 transition disabled:opacity-50 shadow-xs"
                >
                  {isCreatingProduct ? "Saving to Meta..." : "Create Product"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

