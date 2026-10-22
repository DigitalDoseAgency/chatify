"use client";

import React, { useState, useEffect, useRef } from "react";
import { type MetaProductItem, type ProductInput } from "@/lib/meta/catalog";

interface ProductModalProps {
  isOpen: boolean;
  onClose: () => void;
  catalogId: string;
  catalogName?: string;
  existingCurrencies: string[];
  productToEdit?: MetaProductItem | null;
  onSuccess: (savedProduct: ProductInput, isEdit: boolean) => void;
}

const COMMON_CURRENCIES = [
  { code: "USD", symbol: "$", name: "US Dollar" },
  { code: "INR", symbol: "₹", name: "Indian Rupee" },
  { code: "EUR", symbol: "€", name: "Euro" },
  { code: "GBP", symbol: "£", name: "British Pound" },
  { code: "AED", symbol: "د.إ", name: "UAE Dirham" },
  { code: "CAD", symbol: "$", name: "Canadian Dollar" },
  { code: "AUD", symbol: "$", name: "Australian Dollar" },
  { code: "SGD", symbol: "$", name: "Singapore Dollar" },
];

export function ProductModal({
  isOpen,
  onClose,
  catalogId,
  catalogName,
  existingCurrencies,
  productToEdit,
  onSuccess,
}: ProductModalProps) {
  const isEdit = Boolean(productToEdit);

  // Locked currency if catalog has existing products
  const lockedCurrency =
    existingCurrencies.length > 0
      ? existingCurrencies[0].toUpperCase()
      : productToEdit?.currency || "";

  // Form State
  const [retailerId, setRetailerId] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [salePrice, setSalePrice] = useState("");
  const [currency, setCurrency] = useState(lockedCurrency || "USD");
  const [availability, setAvailability] = useState<
    "in stock" | "out of stock" | "preorder" | "available for order"
  >("in stock");
  const [condition, setCondition] = useState<"new" | "refurbished" | "used">("new");
  const [brand, setBrand] = useState("");
  const [category, setCategory] = useState("");
  const [link, setLink] = useState("");
  const [imageLink, setImageLink] = useState("");

  // Media ingestion mode: "upload" | "url"
  const [imageMode, setImageMode] = useState<"upload" | "url">("upload");
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Submission State
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (productToEdit) {
      setRetailerId(productToEdit.retailer_id || productToEdit.id);
      setTitle(productToEdit.name || "");
      setDescription(productToEdit.description || "");
      // Extract numeric price (handles "$149.99", "149.99 USD", "USD 149.99", "1,499.00", "149.99")
      const rawPrice = productToEdit.price || "";
      const numericMatch = rawPrice.match(/[0-9]+(?:[.,][0-9]{1,2})?/);
      setPrice(numericMatch ? numericMatch[0].replace(/,/g, "") : rawPrice);

      const rawSalePrice = productToEdit.sale_price || "";
      const saleMatch = rawSalePrice.match(/[0-9]+(?:[.,][0-9]{1,2})?/);
      setSalePrice(saleMatch ? saleMatch[0].replace(/,/g, "") : rawSalePrice);

      setCurrency(productToEdit.currency || lockedCurrency || "USD");
      setAvailability(
        (productToEdit.availability as any) || "in stock"
      );
      setCondition((productToEdit.condition as any) || "new");
      setBrand(productToEdit.brand || "");
      setCategory(productToEdit.category || "");
      setLink(productToEdit.url || "");
      setImageLink(productToEdit.image_url || "");
      if (productToEdit.image_url) {
        setImageMode("url");
      }
    } else {
      setRetailerId("");
      setTitle("");
      setDescription("");
      setPrice("");
      setSalePrice("");
      setCurrency(lockedCurrency || "USD");
      setAvailability("in stock");
      setCondition("new");
      setBrand("");
      setCategory("");
      setLink("");
      setImageLink("");
      setImageMode("upload");
    }
    setFormError(null);
    setUploadError(null);
  }, [productToEdit, isOpen, lockedCurrency]);

  if (!isOpen) return null;

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingImage(true);
    setUploadError(null);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/catalog/upload-image", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to upload image");
      }

      setImageLink(data.url);
    } catch (err: any) {
      setUploadError(err.message || "Image upload failed");
    } finally {
      setIsUploadingImage(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (!retailerId.trim()) {
      setFormError("Product SKU / Retailer ID is required.");
      return;
    }
    if (!title.trim()) {
      setFormError("Product Title is required.");
      return;
    }
    if (!description.trim()) {
      setFormError("Product Description is required.");
      return;
    }
    const numPrice = Number(price);
    if (!price.trim() || isNaN(numPrice) || numPrice < 0) {
      setFormError("Valid numeric price is required.");
      return;
    }
    if (salePrice.trim()) {
      const numSale = Number(salePrice);
      if (isNaN(numSale) || numSale < 0) {
        setFormError("Sale price must be a valid positive number.");
        return;
      }
      if (numSale >= numPrice) {
        setFormError("Sale price must be lower than the regular price.");
        return;
      }
    }
    if (!imageLink.trim()) {
      setFormError("Product Image is required (upload or provide URL).");
      return;
    }
    if (!link.trim()) {
      setFormError("Website product link is required by Meta.");
      return;
    }

    const payload: ProductInput = {
      retailer_id: retailerId.trim(),
      title: title.trim(),
      description: description.trim(),
      price: price.trim(),
      sale_price: salePrice.trim() || undefined,
      currency: currency.trim().toUpperCase(),
      availability,
      condition,
      image_link: imageLink.trim(),
      link: link.trim(),
      brand: brand.trim() || undefined,
      category: category.trim() || undefined,
    };

    setIsSubmitting(true);

    try {
      if (isEdit && productToEdit) {
        const res = await fetch(
          `/api/catalogs/${catalogId}/products/${encodeURIComponent(productToEdit.id)}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          }
        );
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error || "Failed to update product item");
        }
      } else {
        const res = await fetch(`/api/catalogs/${catalogId}/products`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error || "Failed to create product item");
        }
      }

      onSuccess(payload, isEdit);
      onClose();
    } catch (err: any) {
      setFormError(err.message || "Failed to save product item");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-emerald-950/40 backdrop-blur-xs animate-in fade-in">
      <div className="relative w-full max-w-2xl bg-white rounded-xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between shrink-0 bg-slate-50/70">
          <div>
            <h2 className="text-base font-bold text-slate-800 flex items-center gap-2 flex-wrap">
              <svg className="w-5 h-5 text-emerald-600 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
              </svg>
              <span>{isEdit ? "Edit Product Item" : "Add Product to Catalog"}</span>
              {isEdit && productToEdit?.retailer_id && (
                <span className="font-mono text-[10px] px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 border border-slate-200 font-normal">
                  SKU: {productToEdit.retailer_id}
                </span>
              )}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {catalogName ? `Catalog: ${catalogName} • ` : ""}Manage product details, pricing, and inventory
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
          {formError && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-xs flex items-center gap-2">
              <svg className="w-4 h-4 shrink-0 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              <span>{formError}</span>
            </div>
          )}

          {/* Rejected Policy Advisory */}
          {isEdit && productToEdit?.review_status === "rejected" && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2">
              <svg className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              <div>
                <strong className="block font-semibold">Product Re-Review Notice</strong>
                <span>
                  This item was previously rejected by WhatsApp Commerce Policy. Updating product details and saving will submit it to Meta for re-approval.
                </span>
              </div>
            </div>
          )}

          {/* Locked Currency Advisory */}
          {lockedCurrency && (
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center gap-2">
              <svg className="w-4 h-4 shrink-0 text-amber-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span>
                <strong>Single-Currency Rule:</strong> This catalog is locked to <strong>{lockedCurrency}</strong> currency by WhatsApp Commerce catalog policy.
              </span>
            </div>
          )}

          {/* Basic Info Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Product SKU / Retailer ID <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                disabled={isEdit}
                value={retailerId}
                onChange={(e) => setRetailerId(e.target.value)}
                placeholder="e.g. SKU-1002"
                className={`w-full px-3.5 py-2 rounded-lg border text-xs focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 font-mono ${
                  isEdit
                    ? "bg-slate-50 text-slate-500 cursor-not-allowed border-slate-200"
                    : "bg-white border-slate-200 text-slate-800"
                }`}
              />
              {isEdit && (
                <span className="text-[10px] text-slate-400 mt-0.5 block">
                  Retailer SKU cannot be altered after batch ingestion.
                </span>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Product Title <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={150}
                placeholder="e.g. Ergonomic Office Chair"
                className="w-full px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-slate-800 text-xs focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
              />
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Description <span className="text-red-500">*</span>
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Detailed description of features, materials, and specifications..."
              className="w-full px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-slate-800 text-xs focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 resize-none"
            />
          </div>

          {/* Pricing Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Price Amount <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="e.g. 149.99"
                  className="w-full pl-3.5 pr-14 py-2 rounded-lg border border-slate-200 bg-white text-slate-800 text-xs focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                />
                <span className="absolute right-3.5 top-2 text-xs font-bold text-slate-400">
                  {currency}
                </span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Sale Price (Optional)
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={salePrice}
                  onChange={(e) => setSalePrice(e.target.value)}
                  placeholder="e.g. 119.99"
                  className="w-full pl-3.5 pr-14 py-2 rounded-lg border border-slate-200 bg-white text-slate-800 text-xs focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                />
                <span className="absolute right-3.5 top-2 text-xs font-bold text-slate-400">
                  {currency}
                </span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Currency Code <span className="text-red-500">*</span>
              </label>
              {lockedCurrency ? (
                <div className="px-3.5 py-2 rounded-lg border border-slate-200 bg-slate-50 text-slate-700 text-xs font-semibold flex items-center justify-between">
                  <span>{lockedCurrency}</span>
                  <span className="text-[10px] text-emerald-600 font-medium">Locked</span>
                </div>
              ) : (
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-slate-800 text-xs focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                >
                  {COMMON_CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code} ({c.symbol}) - {c.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          {/* Availability & Condition */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Stock Availability
              </label>
              <select
                value={availability}
                onChange={(e) => setAvailability(e.target.value as any)}
                className="w-full px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-slate-800 text-xs focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
              >
                <option value="in stock">In Stock</option>
                <option value="out of stock">Out of Stock</option>
                <option value="preorder">Preorder</option>
                <option value="available for order">Available for Order</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Item Condition
              </label>
              <select
                value={condition}
                onChange={(e) => setCondition(e.target.value as any)}
                className="w-full px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-slate-800 text-xs focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
              >
                <option value="new">New</option>
                <option value="refurbished">Refurbished</option>
                <option value="used">Used</option>
              </select>
            </div>
          </div>

          {/* Website Link, Brand & Category */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Website URL <span className="text-red-500">*</span>
              </label>
              <input
                type="url"
                value={link}
                onChange={(e) => setLink(e.target.value)}
                placeholder="https://example.com/products/chair"
                className="w-full px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-slate-800 text-xs focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Brand / Manufacturer (Optional)
              </label>
              <input
                type="text"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="e.g. Herman Miller"
                className="w-full px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-slate-800 text-xs focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Category (Optional)
              </label>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="e.g. Office Chairs"
                className="w-full px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-slate-800 text-xs focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
              />
            </div>
          </div>

          {/* Dual-Mode Image Media Ingestion */}
          <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/50 space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-700">
                Product Image <span className="text-red-500">*</span>
              </label>
              <div className="flex items-center rounded-lg bg-slate-200 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setImageMode("upload")}
                  className={`px-3 py-1 rounded-md font-medium transition-colors ${
                    imageMode === "upload"
                      ? "bg-white text-slate-800 shadow-2xs"
                      : "text-slate-600 hover:text-slate-800"
                  }`}
                >
                  Upload File
                </button>
                <button
                  type="button"
                  onClick={() => setImageMode("url")}
                  className={`px-3 py-1 rounded-md font-medium transition-colors ${
                    imageMode === "url"
                      ? "bg-white text-slate-800 shadow-2xs"
                      : "text-slate-600 hover:text-slate-800"
                  }`}
                >
                  External URL
                </button>
              </div>
            </div>

            {uploadError && (
              <p className="text-xs text-red-600">{uploadError}</p>
            )}

            {imageMode === "upload" ? (
              <div className="space-y-3">
                <input
                  type="file"
                  ref={fileInputRef}
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-slate-300 hover:border-emerald-500 rounded-lg p-6 text-center cursor-pointer transition-colors bg-white group"
                >
                  {isUploadingImage ? (
                    <div className="flex items-center justify-center gap-2 text-xs text-slate-500">
                      <svg className="w-5 h-5 animate-spin text-emerald-600" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                      </svg>
                      <span>Uploading image to storage...</span>
                    </div>
                  ) : (
                    <div>
                      <svg className="w-8 h-8 mx-auto text-slate-400 group-hover:text-emerald-500 transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                      <p className="text-xs font-semibold text-slate-700 mt-2">
                        Click to upload product image
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        PNG, JPG, or WebP (max 5MB, minimum 500x500 recommended for optimal display)
                      </p>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div>
                <input
                  type="url"
                  value={imageLink}
                  onChange={(e) => setImageLink(e.target.value)}
                  placeholder="https://example.com/images/product-500x500.jpg"
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-slate-800 text-xs focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                />
              </div>
            )}

            {/* Thumbnail Preview if URL is set */}
            {imageLink && (
              <div className="flex items-center gap-3 p-2.5 rounded-lg bg-white border border-slate-200">
                <img
                  src={imageLink}
                  alt="Product Preview"
                  className="w-14 h-14 rounded-lg object-cover bg-slate-100 border border-slate-200"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src =
                      "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='40' height='40' viewBox='0 0 24 24' fill='none' stroke='%23888' stroke-width='2'%3E%3Crect x='3' y='3' width='18' height='18' rx='2' ry='2'/%3E%3Ccircle cx='8.5' cy='8.5' r='1.5'/%3E%3Cpolyline points='21 15 16 10 5 21'/%3E%3C/svg%3E";
                  }}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-slate-800 truncate">
                    Image Preview
                  </p>
                  <p className="text-[10px] text-slate-400 truncate font-mono">
                    {imageLink}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setImageLink("")}
                  className="p-1 text-slate-400 hover:text-red-500 rounded-md transition-colors"
                  title="Remove image"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                </button>
              </div>
            )}
          </div>

          {/* Action Footer */}
          <div className="pt-2 flex items-center justify-end gap-3 shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-semibold rounded-lg text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || isUploadingImage}
              className="inline-flex items-center gap-2 px-5 py-2 text-xs font-bold rounded-lg bg-[#008069] hover:bg-[#006e5a] text-white shadow-xs disabled:opacity-50 transition-colors cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <svg className="w-4 h-4 animate-spin text-white" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                  </svg>
                  <span>Saving Product...</span>
                </>
              ) : (
                <span>{isEdit ? "Update Product" : "Save Product"}</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
