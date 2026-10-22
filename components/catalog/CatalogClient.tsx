"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  type MetaCatalog,
  type MetaCommerceSettings,
  type MetaProductItem,
  type ProductInput,
} from "@/lib/meta/catalog";
import { CatalogSwitcherBar } from "./CatalogSwitcherBar";
import { CommerceSettingsCard } from "./CommerceSettingsCard";
import { ManageCatalogsModal } from "./ManageCatalogsModal";
import { SwitchCatalogModal } from "./SwitchCatalogModal";
import { ProductInventoryTable } from "./ProductInventoryTable";
import { ProductModal } from "./ProductModal";

interface CatalogClientProps {
  initialCatalogs: MetaCatalog[];
  initialActiveCatalogId: string | null;
  initialCommerceSettings: MetaCommerceSettings;
  hasCatalogPermission: boolean;
  businessId: string | null;
  wabaId?: string;
  error?: string | null;
}

export default function CatalogClient({
  initialCatalogs,
  initialActiveCatalogId,
  initialCommerceSettings,
  hasCatalogPermission,
  businessId,
  wabaId,
  error: initialError,
}: CatalogClientProps) {
  const [catalogs, setCatalogs] = useState<MetaCatalog[]>(initialCatalogs);
  const [activeCatalogId, setActiveCatalogId] = useState<string | null>(initialActiveCatalogId);
  const [selectedCatalogId, setSelectedCatalogId] = useState<string | null>(
    initialActiveCatalogId || (initialCatalogs[0]?.id ?? null)
  );
  const [commerceSettings, setCommerceSettings] = useState<MetaCommerceSettings>(
    initialCommerceSettings
  );

  // Modals
  const [isManageModalOpen, setIsManageModalOpen] = useState(false);
  const [targetCatalogForSwitch, setTargetCatalogForSwitch] = useState<MetaCatalog | null>(null);

  // Product Inventory State
  const [products, setProducts] = useState<MetaProductItem[]>([]);
  const [isLoadingProducts, setIsLoadingProducts] = useState(false);
  const [isRefreshingProducts, setIsRefreshingProducts] = useState(false);
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [productToEdit, setProductToEdit] = useState<MetaProductItem | null>(null);

  // Status & Telemetry
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(initialError ? { type: "error", text: initialError } : null);

  const selectedCatalog =
    catalogs.find((c) => c.id === selectedCatalogId) || catalogs[0] || null;
  const currentActiveCatalog =
    catalogs.find((c) => c.id === activeCatalogId) || null;

  // Existing currencies in this catalog
  const existingCurrencies = useMemo(() => {
    return Array.from(
      new Set(products.map((p) => p.currency).filter(Boolean) as string[])
    );
  }, [products]);

  // Load products for selected catalog
  const loadProducts = useCallback(
    async (catalogId: string, forceRefresh = false) => {
      setIsLoadingProducts(true);
      try {
        const url = `/api/catalogs/${catalogId}/products${forceRefresh ? "?refresh=true" : ""}`;
        const res = await fetch(url);
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error || "Failed to load products");
        }
        setProducts(data.products || []);
      } catch (err: any) {
        setStatusMessage({
          type: "error",
          text: err.message || "Failed to load catalog products",
        });
      } finally {
        setIsLoadingProducts(false);
      }
    },
    []
  );

  // Trigger product fetch when selected catalog changes
  useEffect(() => {
    if (selectedCatalog?.id) {
      loadProducts(selectedCatalog.id);
    } else {
      setProducts([]);
    }
  }, [selectedCatalog?.id, loadProducts]);

  // Purge cache and refresh products
  async function handleRefreshProducts() {
    if (!selectedCatalog?.id) return;
    setIsRefreshingProducts(true);
    setStatusMessage(null);
    try {
      await fetch(`/api/catalogs/${selectedCatalog.id}/refresh`, { method: "POST" });
      await loadProducts(selectedCatalog.id, true);
      setStatusMessage({
        type: "success",
        text: `Refreshed products for catalog "${selectedCatalog.name}".`,
      });
      setTimeout(() => setStatusMessage(null), 4000);
    } catch (err: any) {
      setStatusMessage({
        type: "error",
        text: err.message || "Failed to refresh products",
      });
    } finally {
      setIsRefreshingProducts(false);
    }
  }

  // Delete product item
  async function handleDeleteProduct(product: MetaProductItem) {
    if (!selectedCatalog?.id) return;
    try {
      const res = await fetch(
        `/api/catalogs/${selectedCatalog.id}/products/${encodeURIComponent(product.id)}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to delete product item");
      }

      setProducts((prev) => prev.filter((p) => p.id !== product.id));
      setStatusMessage({
        type: "success",
        text: `Product "${product.name}" deleted from catalog.`,
      });
      setTimeout(() => setStatusMessage(null), 4000);
    } catch (err: any) {
      setStatusMessage({
        type: "error",
        text: err.message || "Failed to delete product item",
      });
    }
  }

  // Refresh from Meta API (all catalogs)
  async function handleRefresh() {
    setIsRefreshing(true);
    setStatusMessage(null);
    try {
      const res = await fetch("/api/catalogs?refresh=true");
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to refresh catalogs");
      }

      setCatalogs(data.catalogs || []);
      if (data.selectedCatalogId) {
        setActiveCatalogId(data.selectedCatalogId);
      }
      if (data.commerceSettings) {
        setCommerceSettings(data.commerceSettings);
      }

      if (selectedCatalog?.id) {
        await loadProducts(selectedCatalog.id, true);
      }

      setStatusMessage({
        type: "success",
        text: `Refreshed ${data.catalogs?.length || 0} catalog(s).`,
      });
      setTimeout(() => setStatusMessage(null), 4000);
    } catch (err: any) {
      setStatusMessage({
        type: "error",
        text: err.message || "Failed to refresh catalogs",
      });
    } finally {
      setIsRefreshing(false);
    }
  }

  // Switch Catalog
  async function handleSwitchCatalog(newCatalogId: string) {
    const res = await fetch("/api/catalogs/switch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ catalogId: newCatalogId }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || "Failed to switch storefront catalog");
    }

    setActiveCatalogId(newCatalogId);
    setSelectedCatalogId(newCatalogId);
    setCommerceSettings((prev) => ({
      ...prev,
      is_catalog_visible: true,
      is_cart_enabled: true,
    }));

    setCatalogs((prev) =>
      prev.map((c) => ({
        ...c,
        is_active: c.id === newCatalogId,
      }))
    );

    setStatusMessage({
      type: "success",
      text: "Active storefront catalog switched successfully.",
    });
    setTimeout(() => setStatusMessage(null), 4000);
  }

  // Update Commerce Settings (Optimistic with Rollback)
  async function handleUpdateCommerceSetting(
    updates: Partial<MetaCommerceSettings> & { sync_all_phone_numbers?: boolean }
  ) {
    const previousSettings = { ...commerceSettings };
    // Optimistic update
    setCommerceSettings((prev) => ({
      ...prev,
      ...(updates.is_cart_enabled !== undefined ? { is_cart_enabled: updates.is_cart_enabled } : {}),
      ...(updates.is_catalog_visible !== undefined ? { is_catalog_visible: updates.is_catalog_visible } : {}),
    }));

    try {
      const res = await fetch("/api/catalogs/commerce-settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to update commerce setting");
      }
      if (data.settings) {
        setCommerceSettings(data.settings);
      }
      setStatusMessage({
        type: "success",
        text: "WhatsApp commerce settings updated successfully.",
      });
      setTimeout(() => setStatusMessage(null), 4000);
    } catch (err: any) {
      // Rollback
      setCommerceSettings(previousSettings);
      setStatusMessage({
        type: "error",
        text: err.message || "Failed to update commerce settings",
      });
      throw err;
    }
  }

  // Helper for inline switcher bar
  async function handleToggleCommerceSetting(
    setting: keyof MetaCommerceSettings,
    value: boolean
  ) {
    await handleUpdateCommerceSetting({ [setting]: value });
  }

  // Catalog Lifecycle Callbacks
  function handleCatalogCreated(newCatalog: { id: string; name: string }) {
    const created: MetaCatalog = {
      id: newCatalog.id,
      name: newCatalog.name,
      product_count: 0,
      vertical: "commerce",
      is_active: false,
    };
    setCatalogs((prev) => [created, ...prev]);
    setSelectedCatalogId(created.id);
    setStatusMessage({
      type: "success",
      text: `Catalog "${newCatalog.name}" created successfully.`,
    });
    setTimeout(() => setStatusMessage(null), 4000);
  }

  function handleCatalogRenamed(catalogId: string, newName: string) {
    setCatalogs((prev) =>
      prev.map((c) => (c.id === catalogId ? { ...c, name: newName } : c))
    );
  }

  function handleCatalogDeleted(catalogId: string) {
    setCatalogs((prev) => prev.filter((c) => c.id !== catalogId));
    if (selectedCatalogId === catalogId) {
      const remaining = catalogs.filter((c) => c.id !== catalogId);
      setSelectedCatalogId(remaining[0]?.id || null);
    }
  }

  function handleProductSaved(savedProduct: ProductInput, isEdit: boolean) {
    if (isEdit) {
      setProducts((prev) =>
        prev.map((p) => {
          if (p.id === productToEdit?.id || p.retailer_id === savedProduct.retailer_id) {
            return {
              ...p,
              name: savedProduct.title,
              description: savedProduct.description,
              price: savedProduct.price.includes(savedProduct.currency)
                ? savedProduct.price
                : `${savedProduct.price} ${savedProduct.currency}`,
              sale_price: savedProduct.sale_price
                ? savedProduct.sale_price.includes(savedProduct.currency)
                  ? savedProduct.sale_price
                  : `${savedProduct.sale_price} ${savedProduct.currency}`
                : undefined,
              currency: savedProduct.currency,
              availability: savedProduct.availability,
              condition: savedProduct.condition,
              image_url: savedProduct.image_link,
              url: savedProduct.link,
              brand: savedProduct.brand,
              category: savedProduct.category,
            };
          }
          return p;
        })
      );
    }
    setStatusMessage({
      type: "success",
      text: isEdit
        ? `Product "${savedProduct.title}" updated successfully.`
        : `Product "${savedProduct.title}" created successfully.`,
    });
    setTimeout(() => setStatusMessage(null), 4000);
    if (selectedCatalog?.id) {
      loadProducts(selectedCatalog.id, true);
    }
  }

  return (
    <div className="space-y-5">
      {/* Toast Alert */}
      {statusMessage && (
        <div
          className={`flex items-center justify-between p-3.5 rounded-xl border text-xs font-medium transition-all ${
            statusMessage.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-red-50 border-red-200 text-red-800"
          }`}
        >
          <div className="flex items-center gap-2">
            {statusMessage.type === "success" ? (
              <svg className="w-4 h-4 text-emerald-600 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
              </svg>
            ) : (
              <svg className="w-4 h-4 text-red-600 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            )}
            <span>{statusMessage.text}</span>
          </div>
          <button
            onClick={() => setStatusMessage(null)}
            className="text-slate-400 hover:text-slate-600"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      )}

      {/* First Section: Catalog Header, Name, Switcher, Manage Catalogs & Metrics */}
      <CatalogSwitcherBar
        catalogs={catalogs}
        selectedCatalogId={selectedCatalogId}
        activeCatalogId={activeCatalogId}
        hasCatalogPermission={hasCatalogPermission}
        commerceSettings={commerceSettings}
        businessId={businessId}
        productCount={products.length}
        onSelectCatalog={(id) => setSelectedCatalogId(id)}
        onRequestSwitch={(target) => setTargetCatalogForSwitch(target)}
        onOpenManageModal={() => setIsManageModalOpen(true)}
        onRefresh={handleRefresh}
        isRefreshing={isRefreshing}
        onToggleCommerceSetting={handleToggleCommerceSetting}
      />

      {/* Dedicated Commerce Settings & Live Simulator Card */}
      <CommerceSettingsCard
        commerceSettings={commerceSettings}
        activeCatalogId={activeCatalogId}
        activeCatalogName={currentActiveCatalog?.name}
        onUpdateSetting={handleUpdateCommerceSetting}
        onOpenManageModal={() => setIsManageModalOpen(true)}
      />

      {/* Product Inventory Table */}
      {selectedCatalog ? (
        <ProductInventoryTable
            products={products}
            isLoading={isLoadingProducts}
            selectedCatalogId={selectedCatalog.id}
            catalogName={selectedCatalog.name}
            onAddProduct={() => {
              setProductToEdit(null);
              setIsProductModalOpen(true);
            }}
            onEditProduct={(product) => {
              setProductToEdit(product);
              setIsProductModalOpen(true);
            }}
            onDeleteProduct={handleDeleteProduct}
            onRefresh={handleRefreshProducts}
            isRefreshing={isRefreshingProducts}
          />
        ) : (
        <div className="p-12 text-center rounded-xl bg-white border border-dashed border-slate-300 space-y-3">
          <div className="w-12 h-12 mx-auto rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
            </svg>
          </div>
          <h3 className="text-base font-semibold text-slate-800">
            No Product Catalogs Available
          </h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            You don&apos;t have any catalogs created under your business account yet. Click &quot;Manage Catalogs&quot; to create your first catalog.
          </p>
          <button
            onClick={() => setIsManageModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold uppercase tracking-wider rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 transition-colors shadow-xs"
          >
            Create First Catalog
          </button>
        </div>
      )}

      {/* Modals */}
      <ManageCatalogsModal
        isOpen={isManageModalOpen}
        onClose={() => setIsManageModalOpen(false)}
        catalogs={catalogs}
        activeCatalogId={activeCatalogId}
        onCatalogCreated={handleCatalogCreated}
        onCatalogRenamed={handleCatalogRenamed}
        onCatalogDeleted={handleCatalogDeleted}
      />

      <SwitchCatalogModal
        isOpen={Boolean(targetCatalogForSwitch)}
        onClose={() => setTargetCatalogForSwitch(null)}
        targetCatalog={targetCatalogForSwitch}
        currentCatalog={currentActiveCatalog}
        onSwitchConfirmed={handleSwitchCatalog}
      />

      {selectedCatalog && (
        <ProductModal
          isOpen={isProductModalOpen}
          onClose={() => {
            setIsProductModalOpen(false);
            setProductToEdit(null);
          }}
          catalogId={selectedCatalog.id}
          catalogName={selectedCatalog.name}
          existingCurrencies={existingCurrencies}
          productToEdit={productToEdit}
          onSuccess={handleProductSaved}
        />
      )}
    </div>
  );
}
