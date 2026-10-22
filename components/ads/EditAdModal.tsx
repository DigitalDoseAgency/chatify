"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  X,
  Pencil,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  ImageIcon,
  MessageCircle,
  Eye,
  ExternalLink,
  Upload,
  Plus,
  Trash2,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  Layers,
} from "./icons";
import { type MetaAd } from "@/lib/db/schema/meta-ads";
import {
  getCurrencySymbol,
  convertSmallestToMajorUnit,
  convertMajorToSmallestUnit,
} from "@/lib/meta/ads-currency";
import {
  VALID_META_CTA_TYPES,
  type MetaCallToActionType,
} from "@/lib/meta/ads-classification";

interface EditAdModalProps {
  isOpen: boolean;
  onClose: () => void;
  ad: MetaAd | null;
  onAdUpdated: (updatedAd: MetaAd) => void;
  accountCurrency?: string;
}

export interface CarouselCardFormItem {
  id: string;
  headline: string;
  description: string;
  imageUrl: string;
  imageHash?: string;
}

const CTA_OPTIONS: Array<{ type: MetaCallToActionType; label: string }> = [
  { type: "WHATSAPP_MESSAGE", label: "Send WhatsApp Message" },
  { type: "CHAT_WITH_US", label: "Chat with Us" },
  { type: "CONTACT_US", label: "Contact Us" },
  { type: "ORDER_NOW", label: "Order Now" },
  { type: "SHOP_NOW", label: "Shop Now" },
  { type: "GET_QUOTE", label: "Get Quote" },
  { type: "BOOK_NOW", label: "Book Now" },
  { type: "LEARN_MORE", label: "Learn More" },
  { type: "SIGN_UP", label: "Sign Up" },
  { type: "APPLY_NOW", label: "Apply Now" },
];

export function EditAdModal({
  isOpen,
  onClose,
  ad,
  onAdUpdated,
  accountCurrency,
}: EditAdModalProps) {
  // Form fields
  const [name, setName] = useState("");
  const [dailyBudgetMajor, setDailyBudgetMajor] = useState<number | string>("");
  const [headline, setHeadline] = useState("");
  const [primaryText, setPrimaryText] = useState("");
  const [description, setDescription] = useState("");
  const [ctaType, setCtaType] = useState<MetaCallToActionType>("WHATSAPP_MESSAGE");

  // Format: Single Image vs Multi-Image Carousel
  const [creativeFormat, setCreativeFormat] = useState<"single" | "carousel">("single");

  // Single Media
  const [mediaUrl, setMediaUrl] = useState("");
  const [imageHash, setImageHash] = useState<string | undefined>(undefined);
  const [isUploadingMedia, setIsUploadingMedia] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Carousel Cards (Multiple Images: 2 to 10)
  const [carouselCards, setCarouselCards] = useState<CarouselCardFormItem[]>([
    { id: "c-1", headline: "Feature 1", description: "Chat with us", imageUrl: "", imageHash: "" },
    { id: "c-2", headline: "Feature 2", description: "Special discounts", imageUrl: "", imageHash: "" },
  ]);
  const [activePreviewCardIndex, setActivePreviewCardIndex] = useState(0);
  const [isBatchUploading, setIsBatchUploading] = useState(false);
  const batchFileInputRef = useRef<HTMLInputElement | null>(null);

  // WhatsApp Greeting Experience
  const [welcomeType, setWelcomeType] = useState<"autofill" | "ice_breakers">("autofill");
  const [autofillText, setAutofillText] = useState("");
  const [iceBreakers, setIceBreakers] = useState<string[]>([
    "Hi! Tell me more about your offers",
    "I'd like to talk to someone",
  ]);

  // Status & Feedback
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"general" | "creative" | "experience">("general");

  const resolvedCurrency = ad?.currency || accountCurrency || "INR";
  const currencySymbol = getCurrencySymbol(resolvedCurrency);

  // Initialize state when modal opens
  useEffect(() => {
    if (isOpen && ad) {
      setName(ad.name || "");
      const budgetMajor = convertSmallestToMajorUnit(ad.dailyBudget, ad.currency);
      setDailyBudgetMajor(budgetMajor > 0 ? budgetMajor : "");
      setHeadline(ad.headline || "");
      setPrimaryText(ad.primaryText || "");
      setDescription((ad.cachedInsights as any)?.description || "");
      setMediaUrl(ad.mediaUrl || "");
      setImageHash(ad.imageHash || undefined);

      // Check if existing ad is Carousel
      const existingCards = (ad.cachedInsights as any)?.carouselCards;
      if (ad.mediaType === "carousel" || (Array.isArray(existingCards) && existingCards.length >= 2)) {
        setCreativeFormat("carousel");
        setCarouselCards(
          existingCards.map((c: any, i: number) => ({
            id: `card-${i + 1}`,
            headline: c.headline || `Item ${i + 1}`,
            description: c.description || "",
            imageUrl: c.imageUrl || "",
            imageHash: c.imageHash || "",
          }))
        );
      } else {
        setCreativeFormat("single");
        setCarouselCards([
          { id: "c-1", headline: ad.headline || "Item 1", description: "", imageUrl: ad.mediaUrl || "", imageHash: ad.imageHash || "" },
          { id: "c-2", headline: "Item 2", description: "Chat to learn more", imageUrl: "", imageHash: "" },
        ]);
      }

      const adCta = (ad.cachedInsights?.ctaType as MetaCallToActionType) || "WHATSAPP_MESSAGE";
      setCtaType(VALID_META_CTA_TYPES.includes(adCta) ? adCta : "WHATSAPP_MESSAGE");

      const wType = (ad.welcomeMessageType as "autofill" | "ice_breakers") || "autofill";
      setWelcomeType(wType);

      const wData = ad.welcomeMessageData as any;
      setAutofillText(
        wData?.autofill_text || "Hi! I am interested in your services and would like more details."
      );

      const existingBreakers: string[] = Array.isArray(wData?.ice_breakers)
        ? wData.ice_breakers
        : Array.isArray(wData?.options)
        ? wData.options.map((o: any) => o.title || String(o))
        : ["Hi! Tell me more about your offers", "I'd like to talk to someone"];

      setIceBreakers(existingBreakers.length > 0 ? existingBreakers : ["Hi! Can you help me?"]);
      setErrorMessage(null);
      setActiveTab("general");
      setActivePreviewCardIndex(0);
    }
  }, [isOpen, ad]);

  if (!isOpen || !ad) return null;

  // Single media file upload handler
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 30 * 1024 * 1024) {
      setErrorMessage("Image file exceeds the 30MB limit.");
      return;
    }

    setIsUploadingMedia(true);
    setErrorMessage(null);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/whatsapp/ads/upload-media", {
        method: "POST",
        body: formData,
      });

      const contentType = res.headers.get("content-type") || "";
      const data = contentType.includes("application/json")
        ? await res.json().catch(() => null)
        : null;

      if (!res.ok || !data?.success) {
        throw new Error(data?.error || `Upload failed with status ${res.status}`);
      }

      setImageHash(data.hash);
      if (data.stagedUrl || data.url) {
        setMediaUrl(data.stagedUrl || data.url);
      }
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : "Failed to upload image.");
    } finally {
      setIsUploadingMedia(false);
    }
  };

  // Multiple Image Batch Upload for Carousel
  const handleBatchImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    if (carouselCards.length + files.length > 10) {
      setErrorMessage("Meta Carousel ads allow a maximum of 10 image cards.");
      return;
    }

    setIsBatchUploading(true);
    setErrorMessage(null);

    try {
      const newCards: CarouselCardFormItem[] = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const formData = new FormData();
        formData.append("file", file);

        const res = await fetch("/api/whatsapp/ads/upload-media", {
          method: "POST",
          body: formData,
        });

        const data = await res.json().catch(() => null);
        if (res.ok && data?.success) {
          const cardUrl = data.stagedUrl || data.url || URL.createObjectURL(file);
          newCards.push({
            id: `card-${Date.now()}-${i}`,
            headline: file.name.replace(/\.[^/.]+$/, "").slice(0, 35) || `Product ${carouselCards.length + i + 1}`,
            description: "Chat with us",
            imageUrl: cardUrl,
            imageHash: data.hash,
          });
        }
      }

      if (newCards.length > 0) {
        // If initial template cards had no images, replace them
        setCarouselCards((prev) => {
          const filtered = prev.filter((c) => c.imageUrl || c.imageHash);
          return [...filtered, ...newCards].slice(0, 10);
        });
      }
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : "Error uploading multiple images.");
    } finally {
      setIsBatchUploading(false);
      if (batchFileInputRef.current) {
        batchFileInputRef.current.value = "";
      }
    }
  };

  // Upload image for a specific carousel card
  const handleCardImageUpload = async (index: number, file: File) => {
    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await fetch("/api/whatsapp/ads/upload-media", {
        method: "POST",
        body: formData,
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success) {
        setCarouselCards((prev) => {
          const updated = [...prev];
          updated[index] = {
            ...updated[index],
            imageUrl: data.stagedUrl || data.url,
            imageHash: data.hash,
          };
          return updated;
        });
      }
    } catch (err: any) {
      setErrorMessage(err.message || "Failed to upload card image.");
    }
  };

  const handleAddCard = () => {
    if (carouselCards.length >= 10) return;
    setCarouselCards((prev) => [
      ...prev,
      {
        id: `card-${Date.now()}`,
        headline: `Item ${prev.length + 1}`,
        description: "Special deal",
        imageUrl: "",
        imageHash: "",
      },
    ]);
  };

  const handleRemoveCard = (index: number) => {
    if (carouselCards.length <= 2) {
      setErrorMessage("Meta Carousel ads require a minimum of 2 image cards.");
      return;
    }
    setCarouselCards((prev) => prev.filter((_, i) => i !== index));
    if (activePreviewCardIndex >= carouselCards.length - 1) {
      setActivePreviewCardIndex(Math.max(0, carouselCards.length - 2));
    }
  };

  const handleCardChange = (index: number, field: "headline" | "description" | "imageUrl", val: string) => {
    setCarouselCards((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: val };
      return updated;
    });
  };

  const handleAddIceBreaker = () => {
    if (iceBreakers.length >= 4) return;
    setIceBreakers((prev) => [...prev, `Question ${prev.length + 1}`]);
  };

  const handleRemoveIceBreaker = (index: number) => {
    setIceBreakers((prev) => prev.filter((_, i) => i !== index));
  };

  const handleIceBreakerChange = (index: number, value: string) => {
    setIceBreakers((prev) => {
      const updated = [...prev];
      updated[index] = value;
      return updated;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErrorMessage("Please enter an ad/campaign name.");
      setActiveTab("general");
      return;
    }

    const budgetVal = Number(dailyBudgetMajor);
    if (isNaN(budgetVal) || budgetVal <= 0) {
      setErrorMessage(`Please enter a valid daily budget in ${resolvedCurrency}.`);
      setActiveTab("general");
      return;
    }

    if (creativeFormat === "carousel") {
      if (carouselCards.length < 2) {
        setErrorMessage("Carousel ads require at least 2 cards.");
        setActiveTab("creative");
        return;
      }
      for (let i = 0; i < carouselCards.length; i++) {
        const c = carouselCards[i];
        if (!c.imageUrl && !c.imageHash) {
          setErrorMessage(`Please upload an image for Carousel Card #${i + 1}.`);
          setActiveTab("creative");
          return;
        }
        if (!c.headline.trim()) {
          setErrorMessage(`Please provide a headline for Carousel Card #${i + 1}.`);
          setActiveTab("creative");
          return;
        }
      }
    }

    setIsSaving(true);
    setErrorMessage(null);

    const budgetSmallestUnit = convertMajorToSmallestUnit(budgetVal, resolvedCurrency);

    const payload: any = {
      name: name.trim(),
      dailyBudget: budgetSmallestUnit,
      headline: headline.trim(),
      primaryText: primaryText.trim(),
      description: description.trim() || undefined,
      ctaType,
      welcomeMessageType: welcomeType,
      welcomeMessageData:
        welcomeType === "ice_breakers"
          ? { ice_breakers: iceBreakers.filter(Boolean) }
          : { autofill_text: autofillText.trim() },
    };

    if (creativeFormat === "carousel") {
      payload.carouselCards = carouselCards.map((c) => ({
        headline: c.headline.trim(),
        description: c.description.trim() || undefined,
        imageUrl: c.imageUrl || undefined,
        imageHash: c.imageHash || undefined,
      }));
      payload.imageUrl = carouselCards[0]?.imageUrl || undefined;
      payload.imageHash = carouselCards[0]?.imageHash || undefined;
    } else {
      payload.imageUrl = mediaUrl || undefined;
      payload.imageHash = imageHash || undefined;
    }

    try {
      const identifier = ad.id || ad.metaAdId || ad.metaCampaignId;
      const res = await fetch(`/api/whatsapp/ads/${encodeURIComponent(identifier)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const contentType = res.headers.get("content-type") || "";
      let data: any = null;
      if (contentType.includes("application/json")) {
        data = await res.json().catch(() => null);
      }

      if (!res.ok || !data?.success) {
        throw new Error(
          data?.error ||
          (res.status === 401
            ? "Session expired. Please log in again."
            : `Failed to update ad on Meta (${res.status}).`)
        );
      }

      const updated = data.ad || {
        ...ad,
        ...payload,
        mediaType: creativeFormat === "carousel" ? "carousel" : "image",
        dailyBudget: budgetSmallestUnit,
      };

      onAdUpdated(updated);
      onClose();
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : "Failed to update ad.");
    } finally {
      setIsSaving(false);
    }
  };

  const activeCard = carouselCards[activePreviewCardIndex] || carouselCards[0];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150 overflow-y-auto"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white rounded-2xl max-w-5xl w-full shadow-2xl border border-slate-200/90 overflow-hidden flex flex-col max-h-[92vh] my-auto animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 shrink-0 bg-slate-50/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 border border-emerald-100">
              <Pencil className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-800">
                Edit Meta Ad Campaign
              </h3>
              <p className="text-xs text-slate-500">
                Update single image or multi-image carousel ads with live WhatsApp preview
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="text-slate-400 hover:text-slate-600 p-1.5 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1 px-6 pt-3 border-b border-slate-100 bg-white shrink-0 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setActiveTab("general")}
            className={`px-3.5 py-2 rounded-t-xl transition-all cursor-pointer border-b-2 ${
              activeTab === "general"
                ? "border-emerald-600 text-emerald-800 bg-emerald-50/40 font-bold"
                : "border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50"
            }`}
          >
            Campaign & Budget
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("creative")}
            className={`px-3.5 py-2 rounded-t-xl transition-all cursor-pointer border-b-2 ${
              activeTab === "creative"
                ? "border-emerald-600 text-emerald-800 bg-emerald-50/40 font-bold"
                : "border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50"
            }`}
          >
            Creative & Carousel Cards
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("experience")}
            className={`px-3.5 py-2 rounded-t-xl transition-all cursor-pointer border-b-2 ${
              activeTab === "experience"
                ? "border-emerald-600 text-emerald-800 bg-emerald-50/40 font-bold"
                : "border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50"
            }`}
          >
            WhatsApp Experience
          </button>
        </div>

        {/* Error notification banner */}
        {errorMessage && (
          <div className="mx-6 mt-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span className="leading-relaxed">{errorMessage}</span>
          </div>
        )}

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left Column: Form Controls (7 cols) */}
            <div className="lg:col-span-7 space-y-4">
              {activeTab === "general" && (
                <div className="space-y-4 animate-in fade-in duration-150">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-700 flex items-center justify-between">
                      <span>Ad / Campaign Name</span>
                      <span className="text-[10px] text-slate-400">Required</span>
                    </label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. WhatsApp Festive Sale 2026"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-800 bg-slate-50/50 focus:bg-white focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-hidden transition-all font-medium"
                      required
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-700 flex items-center justify-between">
                      <span>Daily Budget ({resolvedCurrency})</span>
                      <span className="text-[10px] text-emerald-700 font-semibold">
                        Billed on Meta
                      </span>
                    </label>
                    <div className="relative">
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-xs">
                        {currencySymbol}
                      </span>
                      <input
                        type="number"
                        step="0.01"
                        min="1"
                        value={dailyBudgetMajor}
                        onChange={(e) => setDailyBudgetMajor(e.target.value)}
                        placeholder="500"
                        className="w-full pl-8 pr-4 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-800 bg-slate-50/50 focus:bg-white focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-hidden transition-all font-bold"
                        required
                      />
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2 text-[11px]">
                    <span className="font-bold text-slate-600 block uppercase tracking-wider text-[10px]">
                      Meta Marketing Identifiers
                    </span>
                    <div className="grid grid-cols-2 gap-2 text-slate-500 font-mono">
                      <div>
                        <span className="text-slate-400 block text-[10px]">Campaign ID</span>
                        <span className="truncate block font-semibold text-slate-700">
                          {ad.metaCampaignId}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px]">Ad ID</span>
                        <span className="truncate block font-semibold text-slate-700">
                          {ad.metaAdId}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === "creative" && (
                <div className="space-y-5 animate-in fade-in duration-150">
                  {/* Format Selector: Single Image vs Multi-Image Carousel */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-700 block">
                      Creative Format
                    </label>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => setCreativeFormat("single")}
                        className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                          creativeFormat === "single"
                            ? "border-emerald-500 bg-emerald-50/60 text-emerald-900 font-bold shadow-2xs"
                            : "border-slate-200 bg-white hover:bg-slate-50 text-slate-700"
                        }`}
                      >
                        <span className="flex items-center gap-1.5 font-bold">
                          <ImageIcon className="w-4 h-4 text-emerald-600" />
                          Single Image
                        </span>
                        <span className="text-[11px] text-slate-500 font-normal block mt-0.5">
                          Standard single hero banner image
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setCreativeFormat("carousel")}
                        className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                          creativeFormat === "carousel"
                            ? "border-emerald-500 bg-emerald-50/60 text-emerald-900 font-bold shadow-2xs"
                            : "border-slate-200 bg-white hover:bg-slate-50 text-slate-700"
                        }`}
                      >
                        <span className="flex items-center gap-1.5 font-bold">
                          <Layers className="w-4 h-4 text-emerald-600" />
                          Carousel (Multiple Images)
                        </span>
                        <span className="text-[11px] text-slate-500 font-normal block mt-0.5">
                          2 to 10 scrollable image cards with per-card headlines
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* Primary text */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-700 block">
                      Primary Message Copy (Body Text)
                    </label>
                    <textarea
                      rows={3}
                      value={primaryText}
                      onChange={(e) => setPrimaryText(e.target.value)}
                      placeholder="Tell customers about your products, deals, or prompt them to ask a question on WhatsApp..."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-800 bg-slate-50/50 focus:bg-white focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-hidden transition-all resize-none"
                    />
                  </div>

                  {/* Single Image Section */}
                  {creativeFormat === "single" ? (
                    <div className="space-y-4 p-4 rounded-xl bg-slate-50/80 border border-slate-200/80">
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-700 block">
                          Headline
                        </label>
                        <input
                          type="text"
                          value={headline}
                          onChange={(e) => setHeadline(e.target.value)}
                          placeholder="e.g. Chat with us on WhatsApp & Get 20% Off"
                          className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 bg-white focus:border-emerald-500 outline-hidden font-semibold"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-700 block">
                          Creative Image / Banner
                        </label>
                        <div className="flex items-center gap-3">
                          {mediaUrl ? (
                            <img
                              src={mediaUrl}
                              alt=""
                              className="w-16 h-16 rounded-xl object-cover border border-slate-200 shrink-0"
                            />
                          ) : (
                            <div className="w-16 h-16 rounded-xl bg-slate-100 flex items-center justify-center text-slate-400 shrink-0 border border-slate-200">
                              <ImageIcon className="w-6 h-6" />
                            </div>
                          )}

                          <div className="space-y-1.5 flex-1">
                            <input
                              type="file"
                              ref={fileInputRef}
                              onChange={handleFileChange}
                              accept="image/png,image/jpeg,image/webp"
                              className="hidden"
                            />
                            <button
                              type="button"
                              disabled={isUploadingMedia}
                              onClick={() => fileInputRef.current?.click()}
                              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-2xs cursor-pointer transition-all disabled:opacity-50"
                            >
                              <Upload className="w-3.5 h-3.5 text-slate-500" />
                              <span>{isUploadingMedia ? "Uploading..." : "Upload New Image"}</span>
                            </button>
                            <p className="text-[10px] text-slate-400">
                              Supports PNG, JPG, or WEBP up to 30MB (1:1 square recommended).
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : (
                    /* Carousel (Multiple Cards) Section */
                    <div className="space-y-4 p-4 rounded-xl bg-emerald-50/30 border border-emerald-200/80">
                      <div className="flex items-center justify-between">
                        <div>
                          <span className="text-xs font-bold text-emerald-950 block">
                            Carousel Cards ({carouselCards.length}/10)
                          </span>
                          <span className="text-[11px] text-slate-500 block">
                            Each card appears horizontally with its own image and title.
                          </span>
                        </div>

                        {/* Batch Multi-Upload Button */}
                        <div className="flex items-center gap-2">
                          <input
                            type="file"
                            multiple
                            ref={batchFileInputRef}
                            onChange={handleBatchImageUpload}
                            accept="image/png,image/jpeg,image/webp"
                            className="hidden"
                          />
                          <button
                            type="button"
                            disabled={isBatchUploading || carouselCards.length >= 10}
                            onClick={() => batchFileInputRef.current?.click()}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-2xs cursor-pointer transition-all disabled:opacity-50"
                          >
                            <Upload className="w-3.5 h-3.5" />
                            <span>{isBatchUploading ? "Uploading..." : "Upload Multiple Images"}</span>
                          </button>
                        </div>
                      </div>

                      {/* Cards list */}
                      <div className="space-y-3">
                        {carouselCards.map((card, idx) => (
                          <div
                            key={card.id || idx}
                            className={`p-3.5 rounded-xl border bg-white transition-all ${
                              activePreviewCardIndex === idx
                                ? "border-emerald-500 ring-2 ring-emerald-500/10 shadow-xs"
                                : "border-slate-200"
                            }`}
                          >
                            <div className="flex items-start gap-3">
                              {/* Card Image */}
                              <div className="relative group shrink-0">
                                {card.imageUrl ? (
                                  <img
                                    src={card.imageUrl}
                                    alt=""
                                    className="w-16 h-16 rounded-xl object-cover border border-slate-200"
                                  />
                                ) : (
                                  <div className="w-16 h-16 rounded-xl bg-slate-100 flex items-center justify-center text-slate-400 border border-dashed border-slate-300">
                                    <ImageIcon className="w-5 h-5 text-slate-400" />
                                  </div>
                                )}
                                <label className="absolute inset-0 bg-slate-800/60 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-[10px] font-bold cursor-pointer">
                                  <span>Change</span>
                                  <input
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    onChange={(e) => {
                                      const f = e.target.files?.[0];
                                      if (f) handleCardImageUpload(idx, f);
                                    }}
                                  />
                                </label>
                              </div>

                              {/* Card inputs */}
                              <div className="flex-1 space-y-1.5 min-w-0">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                                    Card #{idx + 1}
                                  </span>
                                  {carouselCards.length > 2 && (
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveCard(idx)}
                                      className="text-slate-400 hover:text-rose-600 p-1 rounded-lg hover:bg-rose-50 cursor-pointer"
                                      title="Delete this card"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                                <input
                                  type="text"
                                  value={card.headline}
                                  onChange={(e) => handleCardChange(idx, "headline", e.target.value)}
                                  placeholder="Card Title (e.g. Winter Jacket 30% Off)"
                                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-800 bg-slate-50/50 focus:bg-white focus:border-emerald-500 outline-hidden font-semibold"
                                />
                                <input
                                  type="text"
                                  value={card.description}
                                  onChange={(e) => handleCardChange(idx, "description", e.target.value)}
                                  placeholder="Optional description / price"
                                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-700 bg-slate-50/50 focus:bg-white focus:border-emerald-500 outline-hidden"
                                />
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>

                      {carouselCards.length < 10 && (
                        <button
                          type="button"
                          onClick={handleAddCard}
                          className="w-full py-2.5 rounded-xl border border-dashed border-emerald-400 text-emerald-800 hover:bg-emerald-50/80 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all"
                        >
                          <Plus className="w-4 h-4" />
                          <span>Add Another Card ({carouselCards.length}/10)</span>
                        </button>
                      )}
                    </div>
                  )}

                  {/* Call to Action Button */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-700 block">
                      Call to Action (Button on Cards)
                    </label>
                    <select
                      value={ctaType}
                      onChange={(e) => setCtaType(e.target.value as MetaCallToActionType)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-800 bg-slate-50/50 focus:bg-white focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-hidden transition-all font-semibold cursor-pointer"
                    >
                      {CTA_OPTIONS.map((opt) => (
                        <option key={opt.type} value={opt.type}>
                          {opt.label} ({opt.type})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {activeTab === "experience" && (
                <div className="space-y-4 animate-in fade-in duration-150">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-700 block">
                      Customer WhatsApp Experience
                    </label>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => setWelcomeType("autofill")}
                        className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                          welcomeType === "autofill"
                            ? "border-emerald-500 bg-emerald-50/60 text-emerald-900 font-bold shadow-2xs"
                            : "border-slate-200 bg-white hover:bg-slate-50 text-slate-700"
                        }`}
                      >
                        <span className="block font-bold">Autofill Message</span>
                        <span className="text-[11px] text-slate-500 font-normal block mt-0.5">
                          Pre-fills customer message bar when they tap the ad
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setWelcomeType("ice_breakers")}
                        className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                          welcomeType === "ice_breakers"
                            ? "border-emerald-500 bg-emerald-50/60 text-emerald-900 font-bold shadow-2xs"
                            : "border-slate-200 bg-white hover:bg-slate-50 text-slate-700"
                        }`}
                      >
                        <span className="block font-bold">Quick Questions</span>
                        <span className="text-[11px] text-slate-500 font-normal block mt-0.5">
                          Shows interactive icebreaker prompt chips in chat
                        </span>
                      </button>
                    </div>
                  </div>

                  {welcomeType === "autofill" ? (
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-700 block">
                        Pre-filled Customer Greeting
                      </label>
                      <textarea
                        rows={3}
                        value={autofillText}
                        onChange={(e) => setAutofillText(e.target.value)}
                        placeholder="Hi! I saw your ad on Facebook and want to know more."
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-800 bg-slate-50/50 focus:bg-white focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-hidden transition-all resize-none"
                      />
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-bold text-slate-700">
                          Icebreaker Questions ({iceBreakers.length}/4)
                        </label>
                        {iceBreakers.length < 4 && (
                          <button
                            type="button"
                            onClick={handleAddIceBreaker}
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 hover:text-emerald-800 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" /> Add Question
                          </button>
                        )}
                      </div>

                      <div className="space-y-2">
                        {iceBreakers.map((q, idx) => (
                          <div key={idx} className="flex items-center gap-2">
                            <input
                              type="text"
                              value={q}
                              onChange={(e) => handleIceBreakerChange(idx, e.target.value)}
                              placeholder={`Question ${idx + 1}`}
                              className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 bg-slate-50/50 focus:bg-white focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-hidden"
                            />
                            {iceBreakers.length > 1 && (
                              <button
                                type="button"
                                onClick={() => handleRemoveIceBreaker(idx)}
                                className="p-2 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Right Column: Live WhatsApp Ad Mockup Preview (5 cols) */}
            <div className="lg:col-span-5 bg-slate-50 rounded-2xl p-4 border border-slate-200/80 flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                    <Eye className="w-3 h-3 text-emerald-600" />
                    Live Preview Mockup
                  </span>
                  {creativeFormat === "carousel" && (
                    <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-full">
                      Card {activePreviewCardIndex + 1} of {carouselCards.length}
                    </span>
                  )}
                </div>

                {/* Feed Card Mockup */}
                <div className="bg-white rounded-xl shadow-xs border border-slate-200/80 overflow-hidden text-xs">
                  <div className="p-3 flex items-center gap-2 border-b border-slate-100">
                    <div className="w-7 h-7 rounded-full bg-emerald-600 text-white flex items-center justify-center font-bold text-[10px]">
                      WA
                    </div>
                    <div>
                      <span className="font-bold text-slate-800 block text-xs truncate max-w-[170px]">
                        {name || "Your Business"}
                      </span>
                      <span className="text-[10px] text-slate-400 block">Sponsored</span>
                    </div>
                  </div>

                  <div className="px-3 py-2 text-[11px] text-slate-700 leading-relaxed min-h-[36px]">
                    {primaryText || "Chat with our team directly on WhatsApp for special discounts and instant responses."}
                  </div>

                  {/* Media (Single vs Carousel Slider) */}
                  <div className="h-44 bg-slate-100 relative overflow-hidden flex items-center justify-center">
                    {creativeFormat === "carousel" ? (
                      activeCard?.imageUrl ? (
                        <img
                          src={activeCard.imageUrl}
                          alt="Carousel Card"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="text-center p-4">
                          <ImageIcon className="w-8 h-8 text-slate-300 mx-auto mb-1" />
                          <span className="text-[11px] text-slate-400 font-medium">
                            Card #{activePreviewCardIndex + 1} Image
                          </span>
                        </div>
                      )
                    ) : mediaUrl ? (
                      <img
                        src={mediaUrl}
                        alt="Ad preview"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="text-center p-4">
                        <ImageIcon className="w-8 h-8 text-slate-300 mx-auto mb-1" />
                        <span className="text-[11px] text-slate-400 font-medium">
                          No image selected
                        </span>
                      </div>
                    )}

                    {/* Carousel Nav Controls */}
                    {creativeFormat === "carousel" && carouselCards.length > 1 && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            setActivePreviewCardIndex((prev) =>
                              prev > 0 ? prev - 1 : carouselCards.length - 1
                            )
                          }
                          className="absolute left-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-white/80 hover:bg-white shadow text-slate-700 flex items-center justify-center cursor-pointer transition-all"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setActivePreviewCardIndex((prev) =>
                              prev < carouselCards.length - 1 ? prev + 1 : 0
                            )
                          }
                          className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-white/80 hover:bg-white shadow text-slate-700 flex items-center justify-center cursor-pointer transition-all"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>

                  {/* CTA Footer Bar */}
                  <div className="p-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <span className="text-[10px] text-slate-400 block font-mono">
                        wa.me
                      </span>
                      <span className="font-bold text-slate-800 block truncate text-xs">
                        {creativeFormat === "carousel"
                          ? activeCard?.headline || "Chat on WhatsApp"
                          : headline || "Chat on WhatsApp"}
                      </span>
                    </div>
                    <span className="shrink-0 px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold text-[10px] shadow-2xs flex items-center gap-1">
                      <MessageCircle className="w-3 h-3" />
                      {CTA_OPTIONS.find((c) => c.type === ctaType)?.label || "Send Message"}
                    </span>
                  </div>
                </div>

                {/* WhatsApp Chat Experience Preview */}
                <div className="bg-[#e5ddd5] rounded-xl p-3 border border-slate-300/80 space-y-2">
                  <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider block">
                    Customer WhatsApp Chat
                  </span>

                  {welcomeType === "autofill" ? (
                    <div className="bg-white rounded-xl rounded-tr-xs p-2.5 max-w-[85%] ml-auto text-[11px] text-slate-800 shadow-2xs font-medium">
                      {autofillText || "Hi! I saw your ad and want to know more."}
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <div className="bg-white rounded-xl rounded-tl-xs p-2 max-w-[85%] text-[10px] text-slate-700 shadow-2xs">
                        Please select an option below:
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {iceBreakers.filter(Boolean).map((q, i) => (
                          <span
                            key={i}
                            className="inline-block bg-white text-emerald-800 text-[10px] font-bold px-2.5 py-1 rounded-full border border-emerald-300 shadow-2xs"
                          >
                            {q}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Notice */}
              <div className="pt-3 border-t border-slate-200 text-[10px] text-slate-400 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>Zero-fee 72hr WhatsApp conversation window active.</span>
              </div>
            </div>
          </div>

          {/* Modal Footer Controls */}
          <div className="flex items-center justify-between pt-4 border-t border-slate-100">
            <span className="text-xs text-slate-400 font-mono">
              Status: <span className="font-bold text-slate-700">{ad.status}</span>
            </span>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                disabled={isSaving}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold cursor-pointer transition-all disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md shadow-emerald-600/20 cursor-pointer transition-all disabled:opacity-50"
              >
                {isSaving ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Saving to Meta...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Save Changes</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
