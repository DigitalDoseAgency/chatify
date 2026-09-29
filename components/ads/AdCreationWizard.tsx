"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  Megaphone,
  Users,
  Rocket,
  LayoutGrid,
  Target,
  DollarSign,
  Image as ImageIcon,
  MessageSquare,
  CheckCircle2,
  ChevronRight,
  ChevronLeft,
  Upload,
  AlertCircle,
  Loader2,
  HelpCircle,
  Plus,
  Trash2,
  MapPin,
  Search,
  Globe,
  Smartphone,
  Monitor,
  Sliders,
  Layers,
} from "./icons";
import { WhatsAppPhoneMockup } from "./WhatsAppPhoneMockup";
import { type MetaGeoLocationResult } from "@/lib/meta/targeting-search";

interface Icebreaker {
  title: string;
  response?: string;
}

export interface SelectedLocationItem extends MetaGeoLocationResult {
  radius?: number;
  distance_unit?: "mile" | "kilometer";
}

interface AdCreationWizardProps {
  businessName?: string;
  businessPhone?: string;
  isWhatsAppConnected?: boolean;
  onSuccess: (newAd: any) => void;
  onCancel: () => void;
}

export function AdCreationWizard({
  businessName = "Your Business",
  businessPhone,
  isWhatsAppConnected = true,
  onSuccess,
  onCancel,
}: AdCreationWizardProps) {
  const [currentStep, setCurrentStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Step 1: Campaign info
  const [campaignName, setCampaignName] = useState("");
  const [objective, setObjective] = useState<"OUTCOME_ENGAGEMENT" | "OUTCOME_LEADS" | "OUTCOME_SALES">(
    "OUTCOME_ENGAGEMENT"
  );

  // Step 2: Budget & Audience Targeting
  const [dailyBudgetDollars, setDailyBudgetDollars] = useState(20);
  const [currency, setCurrency] = useState("USD");
  const [selectedCountries, setSelectedCountries] = useState<string[]>(["US"]);
  const [selectedLocations, setSelectedLocations] = useState<SelectedLocationItem[]>([]);
  const [locationSearchQuery, setLocationSearchQuery] = useState("");
  const [locationSearchResults, setLocationSearchResults] = useState<MetaGeoLocationResult[]>([]);
  const [isSearchingLocations, setIsSearchingLocations] = useState(false);
  const [showLocationDropdown, setShowLocationDropdown] = useState(false);
  const locationDropdownRef = useRef<HTMLDivElement>(null);

  const [ageMin, setAgeMin] = useState(21);
  const [ageMax, setAgeMax] = useState(60);
  const [genderSelection, setGenderSelection] = useState<"all" | "male" | "female">("all");
  const [audienceMode, setAudienceMode] = useState<"advantage" | "manual">("advantage");

  // Step 2: Placements & Devices
  const [placementType, setPlacementType] = useState<"AUTOMATIC" | "MANUAL">("AUTOMATIC");
  const [publisherPlatforms, setPublisherPlatforms] = useState<string[]>([
    "facebook",
    "instagram",
    "messenger",
  ]);
  const [facebookPositions, setFacebookPositions] = useState<string[]>([
    "feed",
    "story",
    "facebook_reels",
    "marketplace",
    "search",
  ]);
  const [instagramPositions, setInstagramPositions] = useState<string[]>([
    "stream",
    "story",
    "reels",
    "explore",
  ]);
  const [messengerPositions, setMessengerPositions] = useState<string[]>([
    "messenger_home",
    "story",
  ]);
  const [deviceSelection, setDeviceSelection] = useState<"all" | "mobile" | "desktop">("all");

  // Step 3: Creative & Copywriting
  const [headline, setHeadline] = useState("");
  const [primaryText, setPrimaryText] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [previewUrl, setPreviewUrl] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadedImageHash, setUploadedImageHash] = useState<string | null>(null);

  // Preflight Diagnostic Status
  const [preflightStatus, setPreflightStatus] = useState<{
    checked: boolean;
    loading: boolean;
    adsManagement: boolean;
    pagesManageAds: boolean;
    adAccountValid: boolean;
    adAccountName?: string;
    adAccountCurrency?: string;
    pageValid?: boolean;
    pageName?: string;
    pageWhatsappLinked?: boolean;
    isDedicatedToken: boolean;
    error?: string | null;
  }>({
    checked: false,
    loading: false,
    adsManagement: true,
    pagesManageAds: true,
    adAccountValid: true,
    isDedicatedToken: false,
  });

  // Run pre-flight health check on mount
  useEffect(() => {
    let isMounted = true;
    async function runPreflight() {
      setPreflightStatus((prev) => ({ ...prev, loading: true }));
      try {
        const res = await fetch("/api/whatsapp/ads/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ save: false }),
        });
        const data = await res.json();
        if (isMounted && data.success) {
          const detectedCurrency = data.adAccount?.currency || "USD";
          setCurrency(detectedCurrency);
          if (detectedCurrency === "INR") {
            setDailyBudgetDollars((prev) => (prev === 20 ? 500 : prev));
            setSelectedCountries((prev) => (prev.length === 1 && prev[0] === "US" ? ["IN"] : prev));
          }
          setPreflightStatus({
            checked: true,
            loading: false,
            adsManagement: Boolean(data.permissions?.ads_management),
            pagesManageAds: Boolean(data.permissions?.pages_manage_ads),
            adAccountValid: Boolean(data.adAccount?.valid),
            adAccountName: data.adAccount?.name,
            adAccountCurrency: detectedCurrency,
            pageValid: Boolean(data.page?.valid),
            pageName: data.page?.name,
            pageWhatsappLinked: Boolean(data.page?.whatsappLinked),
            isDedicatedToken: Boolean(data.permissions?.isDedicatedToken),
            error: data.permissions?.error || data.adAccount?.error || null,
          });
        } else if (isMounted) {
          setPreflightStatus((prev) => ({
            ...prev,
            checked: true,
            loading: false,
            error: data.error || "Could not verify Meta Ads credentials.",
          }));
        }
      } catch (e: any) {
        if (isMounted) {
          setPreflightStatus((prev) => ({
            ...prev,
            checked: true,
            loading: false,
            error: e.message || "Network error during preflight check.",
          }));
        }
      }
    }
    runPreflight();
    return () => {
      isMounted = false;
    };
  }, []);

  // Debounced location search effect
  useEffect(() => {
    const trimmed = locationSearchQuery.trim();
    if (!trimmed || trimmed.length < 2) {
      setLocationSearchResults([]);
      setIsSearchingLocations(false);
      return;
    }

    const timer = setTimeout(async () => {
      setIsSearchingLocations(true);
      try {
        const primaryCountry = selectedCountries[0] || (currency === "INR" ? "IN" : "US");
        const res = await fetch(
          `/api/whatsapp/ads/locations/search?q=${encodeURIComponent(trimmed)}&country_code=${encodeURIComponent(primaryCountry)}`
        );
        const data = await res.json();
        if (data.success && Array.isArray(data.locations)) {
          setLocationSearchResults(data.locations);
          setShowLocationDropdown(true);
        }
      } catch (err) {
        console.error("Location search error:", err);
      } finally {
        setIsSearchingLocations(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [locationSearchQuery, selectedCountries, currency]);

  // Click-outside listener for location dropdown
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        locationDropdownRef.current &&
        !locationDropdownRef.current.contains(event.target as Node)
      ) {
        setShowLocationDropdown(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleAddLocation = (loc: MetaGeoLocationResult) => {
    if (!selectedLocations.some((item) => item.key === loc.key)) {
      setSelectedLocations([
        ...selectedLocations,
        {
          ...loc,
          radius: loc.type === "city" ? 25 : undefined,
          distance_unit: "mile",
        },
      ]);
    }
    setLocationSearchQuery("");
    setShowLocationDropdown(false);
  };

  const handleRemoveLocation = (key: string) => {
    setSelectedLocations(selectedLocations.filter((item) => item.key !== key));
  };

  const handleUpdateRadius = (key: string, radius: number) => {
    setSelectedLocations(
      selectedLocations.map((item) =>
        item.key === key ? { ...item, radius } : item
      )
    );
  };

  // Step 4: WhatsApp Experience
  const [greetingText, setGreetingText] = useState(
    "Hi there! Thanks for reaching out. How can our team assist you today?"
  );
  const [welcomeType, setWelcomeType] = useState<"autofill" | "ice_breakers">("autofill");
  const [autofillContent, setAutofillContent] = useState(
    "Hi! I saw your ad and would like to learn more."
  );
  const [icebreakers, setIcebreakers] = useState<Icebreaker[]>([
    { title: "View Catalog & Pricing", response: "I'd like to check out your pricing and catalog." },
    { title: "Book a Consultation", response: "Can I schedule a quick consultation?" },
    { title: "Chat with an Agent", response: "I have a few questions for an agent." },
  ]);

  // Handle direct media file upload to portal staging & Meta
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Client-side validation: format and size
    const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];
    if (!allowedTypes.includes(file.type)) {
      setErrorMessage("Please select a valid image file (JPG, PNG, WEBP, or GIF).");
      return;
    }

    const MAX_SIZE = 30 * 1024 * 1024; // 30MB
    if (file.size > MAX_SIZE) {
      setErrorMessage("Image file size exceeds the 30MB limit.");
      return;
    }

    setImageFile(file);
    const objectUrl = URL.createObjectURL(file);
    setPreviewUrl(objectUrl);
    setUploadingImage(true);
    setErrorMessage(null);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/whatsapp/ads/upload-media", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to upload image to Meta Ad library.");
      }

      setUploadedImageHash(data.hash);
      // Store the permanent staged URL, NEVER the blob URL
      if (data.stagedUrl || data.url) {
        setImageUrl(data.stagedUrl || data.url);
      }
    } catch (err: any) {
      console.error("Media upload error:", err);
      setErrorMessage(err.message || "Could not upload image to Meta.");
    } finally {
      setUploadingImage(false);
    }
  };

  const handleRemoveImage = () => {
    setImageFile(null);
    setImageUrl("");
    setPreviewUrl("");
    setUploadedImageHash(null);
    setErrorMessage(null);
  };

  const addIcebreaker = () => {
    if (icebreakers.length < 4) {
      setIcebreakers([...icebreakers, { title: "", response: "" }]);
    }
  };

  const updateIcebreaker = (index: number, field: "title" | "response", val: string) => {
    const next = [...icebreakers];
    next[index][field] = val;
    setIcebreakers(next);
  };

  const removeIcebreaker = (index: number) => {
    setIcebreakers(icebreakers.filter((_, i) => i !== index));
  };

  // Validation before proceeding
  const validateStep = (step: number) => {
    setErrorMessage(null);
    if (step === 1) {
      if (!campaignName.trim()) {
        setErrorMessage("Please enter a campaign name.");
        return false;
      }
    }
    if (step === 2) {
      const isINR = currency === "INR";
      const minBudget = isINR ? 100 : 1;
      const currSymbol = isINR ? "₹" : currency === "EUR" ? "€" : currency === "GBP" ? "£" : "$";
      if (dailyBudgetDollars < minBudget) {
        setErrorMessage(`Daily budget must be at least ${currSymbol}${minBudget} for ${currency} ad accounts.`);
        return false;
      }
      if (selectedCountries.length === 0 && selectedLocations.length === 0) {
        setErrorMessage("Please select at least one target country or searched location.");
        return false;
      }
      if (placementType === "MANUAL") {
        if (publisherPlatforms.length === 0) {
          setErrorMessage("Please select at least one publisher platform (Facebook, Instagram, or Messenger) under Manual Placements.");
          return false;
        }
        const hasFb = publisherPlatforms.includes("facebook") && facebookPositions.length > 0;
        const hasIg = publisherPlatforms.includes("instagram") && instagramPositions.length > 0;
        const hasMsg = publisherPlatforms.includes("messenger") && messengerPositions.length > 0;
        if (!hasFb && !hasIg && !hasMsg) {
          setErrorMessage("Please select at least one placement position (e.g. Feed, Stories, Reels) for your selected platforms.");
          return false;
        }
      }
    }
    if (step === 3) {
      if (!headline.trim()) {
        setErrorMessage("Please provide an ad headline.");
        return false;
      }
      if (headline.length > 40) {
        setErrorMessage("Headline must be 40 characters or fewer for optimal Meta feed delivery.");
        return false;
      }
      if (!primaryText.trim()) {
        setErrorMessage("Please provide primary ad text copy.");
        return false;
      }
      if (uploadingImage) {
        setErrorMessage("Please wait for your ad creative image to finish uploading.");
        return false;
      }
      if (!uploadedImageHash && !imageUrl && !previewUrl) {
        setErrorMessage("Please upload or provide an ad banner image.");
        return false;
      }
    }
    if (step === 4) {
      if (!greetingText.trim()) {
        setErrorMessage("Please enter a WhatsApp greeting message.");
        return false;
      }
      if (greetingText.length > 300) {
        setErrorMessage("Greeting text cannot exceed 300 characters.");
        return false;
      }
      if (welcomeType === "ice_breakers") {
        if (icebreakers.length === 0) {
          setErrorMessage("Please configure at least 1 icebreaker question, or switch to Autofill.");
          return false;
        }
        for (let i = 0; i < icebreakers.length; i++) {
          if (!icebreakers[i].title.trim()) {
            setErrorMessage(`Icebreaker #${i + 1} title cannot be empty.`);
            return false;
          }
          if (icebreakers[i].title.length > 80) {
            setErrorMessage(`Icebreaker #${i + 1} title exceeds 80 characters limit.`);
            return false;
          }
        }
      }
    }
    return true;
  };

  const handleNext = () => {
    if (validateStep(currentStep)) {
      setCurrentStep((prev) => Math.min(prev + 1, 4));
    }
  };

  const handleBack = () => {
    setErrorMessage(null);
    setCurrentStep((prev) => Math.max(prev - 1, 1));
  };

  // Submit to Meta Marketing API
  const handleSubmit = async () => {
    if (!validateStep(4)) return;

    if (!isWhatsAppConnected && !businessPhone) {
      setErrorMessage(
        "Click to WhatsApp ads require an active WhatsApp Business number. Please connect WhatsApp in your settings before publishing campaigns."
      );
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);

    try {
      // Build gender targeting array
      const genders =
        genderSelection === "male" ? [1] : genderSelection === "female" ? [2] : undefined;

      // Compile geo_locations payload
      const geoLocationsPayload: Record<string, unknown> = {};

      if (selectedLocations.length > 0) {
        const countriesList: string[] = [];
        const regionsList: Array<{ key: string }> = [];
        const citiesList: Array<{ key: string; radius?: number; distance_unit?: "mile" | "kilometer" }> = [];
        const zipsList: Array<{ key: string }> = [];

        for (const loc of selectedLocations) {
          if (loc.type === "country") {
            countriesList.push(loc.key);
          } else if (loc.type === "region") {
            regionsList.push({ key: loc.key });
          } else if (loc.type === "city") {
            citiesList.push({
              key: loc.key,
              radius: loc.radius || 25,
              distance_unit: loc.distance_unit || "mile",
            });
          } else if (loc.type === "zip") {
            zipsList.push({ key: loc.key });
          }
        }

        if (countriesList.length > 0) geoLocationsPayload.countries = countriesList;
        if (regionsList.length > 0) geoLocationsPayload.regions = regionsList;
        if (citiesList.length > 0) geoLocationsPayload.cities = citiesList;
        if (zipsList.length > 0) geoLocationsPayload.zips = zipsList;
      }

      if (Object.keys(geoLocationsPayload).length === 0) {
        geoLocationsPayload.countries = selectedCountries.length > 0 ? selectedCountries : ["US"];
      }
      geoLocationsPayload.location_types = ["home", "recent"];

      const payload = {
        campaignName: campaignName.trim(),
        objective,
        dailyBudget: Math.round(dailyBudgetDollars * 100), // Smallest currency unit (cents / paise)
        currency,
        targeting: {
          ageMin,
          ageMax: audienceMode === "advantage" ? 65 : ageMax,
          genders,
          advantageAudience: audienceMode === "advantage" ? 1 : 0,
          placementType,
          publisherPlatforms: placementType === "MANUAL" ? publisherPlatforms : undefined,
          facebookPositions: placementType === "MANUAL" && publisherPlatforms.includes("facebook") ? facebookPositions : undefined,
          instagramPositions: placementType === "MANUAL" && publisherPlatforms.includes("instagram") ? instagramPositions : undefined,
          messengerPositions: placementType === "MANUAL" && publisherPlatforms.includes("messenger") ? messengerPositions : undefined,
          devicePlatforms: deviceSelection === "mobile" ? ["mobile"] : deviceSelection === "desktop" ? ["desktop"] : ["mobile", "desktop"],
        },
        geoLocations: geoLocationsPayload,
        headline: headline.trim(),
        primaryText: primaryText.trim(),
        description: description.trim() || undefined,
        imageUrl: !uploadedImageHash && imageUrl && !imageUrl.startsWith("blob:") ? imageUrl : undefined,
        imageHash: uploadedImageHash || undefined,
        welcomeMessage:
          welcomeType === "autofill"
            ? {
                type: "autofill",
                greetingText: greetingText.trim(),
                autofillContent: autofillContent.trim(),
              }
            : {
                type: "ice_breakers",
                greetingText: greetingText.trim(),
                icebreakers: icebreakers.map((ib) => ({
                  title: ib.title.trim(),
                  response: (ib.response || ib.title).trim(),
                })),
              },
        status: "PAUSED", // Safe default so ad doesn't immediately consume budget before review
      };

      const res = await fetch("/api/whatsapp/ads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to create Meta Click to WhatsApp Ad.");
      }

      onSuccess(data.ad);
    } catch (err: any) {
      console.error("Ad creation error:", err);
      setErrorMessage(err.message || "An unexpected error occurred while publishing your ad.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-3xl shadow-xs overflow-hidden animate-in fade-in-50 duration-300">
      {/* Header with Progress Steps */}
      <div className="bg-slate-50 p-6 border-b border-slate-200">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <Megaphone className="w-5 h-5 text-emerald-600" />
              Create Click to WhatsApp Campaign
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Launch targeted campaigns that guide high-intent prospects straight into WhatsApp.
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer self-start sm:self-auto"
          >
            Cancel
          </button>
        </div>

        {/* Step Indicators */}
        <div className="grid grid-cols-4 gap-2">
          {[
            { num: 1, label: "Objective", icon: Target },
            { num: 2, label: "Budget & Audience", icon: DollarSign },
            { num: 3, label: "Creative & Copy", icon: ImageIcon },
            { num: 4, label: "WhatsApp Welcome", icon: MessageSquare },
          ].map((s) => {
            const Icon = s.icon;
            const isActive = currentStep === s.num;
            const isDone = currentStep > s.num;
            return (
              <div
                key={s.num}
                className={`flex items-center gap-2 p-2.5 rounded-xl border transition-all ${
                  isActive
                    ? "bg-emerald-50 border-emerald-500 text-emerald-900 font-semibold shadow-2xs"
                    : isDone
                    ? "bg-emerald-50/60 border-emerald-300 text-emerald-800"
                    : "bg-white border-slate-200 text-slate-400"
                }`}
              >
                <div
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-xs shrink-0 ${
                    isActive
                      ? "bg-emerald-600 text-white"
                      : isDone
                      ? "bg-emerald-600 text-white"
                      : "bg-slate-100 border border-slate-200 text-slate-500"
                  }`}
                >
                  {isDone ? <CheckCircle2 className="w-3.5 h-3.5" /> : s.num}
                </div>
                <span className="text-xs truncate hidden sm:inline">{s.label}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Global Error Banner */}
      {errorMessage && (
        <div className="m-6 mb-0 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between gap-3 animate-in fade-in-50">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="text-rose-400 hover:text-rose-600 font-bold"
          >
            ✕
          </button>
        </div>
      )}

      {/* Wizard Step Content */}
      <div className="p-6">
        {/* STEP 1: CAMPAIGN OBJECTIVE */}
        {currentStep === 1 && (
          <div className="space-y-6 max-w-2xl">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                Campaign Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                placeholder="e.g. Summer Sale - WhatsApp Leads"
                value={campaignName}
                onChange={(e) => setCampaignName(e.target.value)}
                className="w-full text-sm font-medium border border-slate-300 rounded-xl px-4 py-2.5 outline-hidden focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                Optimization Objective
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  {
                    id: "OUTCOME_ENGAGEMENT",
                    title: "Conversations (Recommended)",
                    desc: "Find users most likely to initiate a conversation with your WhatsApp Business profile.",
                    badge: "Best for WhatsApp",
                  },
                  {
                    id: "OUTCOME_LEADS",
                    title: "Lead Generation",
                    desc: "Capture contact information and generate qualified prospects directly in chat.",
                  },
                  {
                    id: "OUTCOME_SALES",
                    title: "Direct Sales & Orders",
                    desc: "Drive inquiries for products, custom quotes, and WhatsApp catalog checkout.",
                  },
                ].map((obj) => (
                  <div
                    key={obj.id}
                    onClick={() => setObjective(obj.id as any)}
                    className={`p-4 rounded-2xl border-2 cursor-pointer transition-all ${
                      objective === obj.id
                        ? "border-emerald-500 bg-emerald-50/50 shadow-xs"
                        : "border-slate-200 hover:border-slate-300 bg-white"
                    }`}
                  >
                    <div>
                      {obj.badge && (
                        <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-600 text-white mb-2">
                          {obj.badge}
                        </span>
                      )}
                      <h4 className="font-semibold text-xs text-slate-900">{obj.title}</h4>
                      <p className="text-[11px] text-slate-500 mt-1 leading-normal">
                        {obj.desc}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* STEP 2: BUDGET & AUDIENCE TARGETING */}
        {currentStep === 2 && (
          <div className="space-y-6 max-w-2xl">
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                  Daily Budget ({currency})
                </label>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Meta will optimize delivery to maximize conversations within this daily spend (minimum {currency === "INR" ? "₹100" : "$1"}).
                </p>
              </div>
              <div className="flex items-center gap-1 bg-white border border-slate-300 rounded-xl px-3 py-1.5 shadow-2xs">
                <span className="text-sm font-semibold text-slate-500">
                  {currency === "INR" ? "₹" : currency === "EUR" ? "€" : currency === "GBP" ? "£" : "$"}
                </span>
                <input
                  type="number"
                  min={currency === "INR" ? "100" : "1"}
                  max="1000000"
                  value={dailyBudgetDollars}
                  onChange={(e) => setDailyBudgetDollars(Number(e.target.value))}
                  className="w-24 text-sm font-bold text-slate-900 outline-hidden text-right"
                />
                <span className="text-xs text-slate-400">/day</span>
              </div>
            </div>

            {/* Geolocation Targeting Search via Meta /search Endpoint */}
            <div className="space-y-3" ref={locationDropdownRef}>
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                  Geolocation Targeting (Meta Search API)
                </label>
                <span className="text-[11px] text-slate-400">
                  Search Cities, Regions, Postal Codes
                </span>
              </div>

              {/* Search Bar Input */}
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  {isSearchingLocations ? (
                    <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
                  ) : (
                    <Search className="w-4 h-4" />
                  )}
                </div>
                <input
                  type="text"
                  placeholder="Search city, state, zip code or country (e.g. San Francisco, 90210, Texas)..."
                  value={locationSearchQuery}
                  onChange={(e) => {
                    setLocationSearchQuery(e.target.value);
                    if (e.target.value.trim().length >= 2) {
                      setShowLocationDropdown(true);
                    }
                  }}
                  onFocus={() => {
                    if (locationSearchResults.length > 0) {
                      setShowLocationDropdown(true);
                    }
                  }}
                  className="w-full pl-10 pr-4 py-2.5 text-xs rounded-xl border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-hidden transition"
                />

                {/* Dropdown Suggestions */}
                {showLocationDropdown && locationSearchResults.length > 0 && (
                  <div className="absolute z-20 left-0 right-0 mt-1.5 bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden max-h-60 overflow-y-auto">
                    {locationSearchResults.map((loc) => {
                      const isAlreadySelected = selectedLocations.some(
                        (item) => item.key === loc.key
                      );

                      return (
                        <div
                          key={loc.key}
                          onClick={() => {
                            if (!isAlreadySelected) handleAddLocation(loc);
                          }}
                          className={`px-4 py-2.5 text-xs flex items-center justify-between border-b border-slate-100 last:border-0 transition-colors ${
                            isAlreadySelected
                              ? "bg-slate-50 opacity-60 cursor-default"
                              : "hover:bg-emerald-50/60 cursor-pointer"
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                            <div className="truncate">
                              <span className="font-bold text-slate-900">
                                {loc.name}
                              </span>
                              {(loc.region || loc.countryName) && (
                                <span className="text-slate-400 ml-1">
                                  — {[loc.region, loc.countryName].filter(Boolean).join(", ")}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-[10px] uppercase font-mono font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
                              {loc.type}
                            </span>
                            {isAlreadySelected ? (
                              <span className="text-[10px] font-bold text-emerald-700">
                                Added
                              </span>
                            ) : (
                              <span className="text-[11px] font-bold text-emerald-600 hover:underline">
                                + Add
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Selected Locations Chips */}
              {selectedLocations.length > 0 && (
                <div className="space-y-2 pt-1">
                  <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                    Targeted Geographic Areas ({selectedLocations.length})
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {selectedLocations.map((loc) => (
                      <div
                        key={loc.key}
                        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs bg-emerald-50 border border-emerald-200 text-emerald-900 shadow-2xs"
                      >
                        <MapPin className="w-3 h-3 text-emerald-600 shrink-0" />
                        <span className="font-semibold">
                          {loc.name}
                          {loc.region ? `, ${loc.region}` : ""} ({loc.countryCode || loc.type})
                        </span>

                        {/* City Radius selector */}
                        {loc.type === "city" && (
                          <div className="flex items-center gap-1 pl-1 border-l border-emerald-200">
                            <span className="text-[10px] text-emerald-700">+</span>
                            <select
                              value={loc.radius || 25}
                              onChange={(e) =>
                                handleUpdateRadius(loc.key, Number(e.target.value))
                              }
                              className="text-[10px] font-bold bg-white border border-emerald-300 rounded-md px-1 py-0.5 text-emerald-800 outline-hidden"
                            >
                              <option value={10}>10 mi</option>
                              <option value={15}>15 mi</option>
                              <option value={25}>25 mi</option>
                              <option value={50}>50 mi</option>
                            </select>
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={() => handleRemoveLocation(loc.key)}
                          className="text-emerald-700 hover:text-rose-600 font-bold ml-1 cursor-pointer"
                          title="Remove location"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Quick Country Buttons (Fallback / Supplemental) */}
              <div className="pt-2">
                <span className="block text-[11px] font-semibold text-slate-500 mb-1.5">
                  Or select primary country:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { code: "US", name: "United States" },
                    { code: "IN", name: "India" },
                    { code: "GB", name: "United Kingdom" },
                    { code: "CA", name: "Canada" },
                    { code: "AE", name: "United Arab Emirates" },
                    { code: "AU", name: "Australia" },
                    { code: "DE", name: "Germany" },
                  ].map((c) => {
                    const isSelected = selectedCountries.includes(c.code);
                    return (
                      <button
                        key={c.code}
                        type="button"
                        onClick={() => {
                          if (isSelected) {
                            if (selectedCountries.length > 1) {
                              setSelectedCountries(
                                selectedCountries.filter((code) => code !== c.code)
                              );
                            }
                          } else {
                            setSelectedCountries([...selectedCountries, c.code]);
                          }
                        }}
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-all cursor-pointer ${
                          isSelected
                            ? "bg-slate-800 border-slate-800 text-white shadow-2xs"
                            : "bg-white border-slate-200 text-slate-600 hover:border-slate-300"
                        }`}
                      >
                        {c.name} ({c.code})
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                    Age Range: {ageMin} - {ageMax}{ageMax === 65 ? "+" : ""}
                  </label>
                </div>
                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min="18"
                    max="65"
                    value={ageMin}
                    onChange={(e) => setAgeMin(Math.min(Number(e.target.value), ageMax - 1))}
                    className="w-full accent-emerald-600"
                  />
                  <input
                    type="range"
                    min="18"
                    max="65"
                    value={ageMax}
                    onChange={(e) => {
                      const newMax = Math.max(Number(e.target.value), ageMin + 1);
                      setAgeMax(newMax);
                      if (newMax < 65 && audienceMode === "advantage") {
                        // Switch to manual if user drags ceiling below 65
                        setAudienceMode("manual");
                      }
                    }}
                    className="w-full accent-emerald-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                  Gender
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(["all", "male", "female"] as const).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setGenderSelection(g)}
                      className={`py-2 rounded-xl text-xs font-medium border capitalize cursor-pointer transition-all ${
                        genderSelection === g
                          ? "bg-emerald-600 border-emerald-600 text-white shadow-2xs"
                          : "bg-white border-slate-300 text-slate-700 hover:border-slate-400"
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Audience Targeting & Automation Mode */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                  Audience Targeting Mode
                </label>
                <span className="text-[11px] text-slate-400">
                  Meta AI vs Strict Controls
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div
                  onClick={() => setAudienceMode("advantage")}
                  className={`p-3.5 rounded-2xl border-2 cursor-pointer transition-all ${
                    audienceMode === "advantage"
                      ? "border-emerald-600 bg-emerald-50/50 shadow-2xs"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-emerald-600" />
                      Advantage+ Audience
                    </span>
                    <span
                      className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                        audienceMode === "advantage"
                          ? "border-emerald-600 bg-emerald-600 text-white"
                          : "border-slate-300"
                      }`}
                    >
                      {audienceMode === "advantage" && (
                        <div className="w-1.5 h-1.5 rounded-full bg-white" />
                      )}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    Meta automatically expands audience delivery to reach people most likely to start a conversation, using your targeting suggestions as a guide.
                  </p>
                </div>

                <div
                  onClick={() => setAudienceMode("manual")}
                  className={`p-3.5 rounded-2xl border-2 cursor-pointer transition-all ${
                    audienceMode === "manual"
                      ? "border-emerald-600 bg-emerald-50/50 shadow-2xs"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      <Sliders className="w-3.5 h-3.5 text-emerald-600" />
                      Strict Manual Audience
                    </span>
                    <span
                      className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                        audienceMode === "manual"
                          ? "border-emerald-600 bg-emerald-600 text-white"
                          : "border-slate-300"
                      }`}
                    >
                      {audienceMode === "manual" && (
                        <div className="w-1.5 h-1.5 rounded-full bg-white" />
                      )}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    Strictly limits ad impressions to your selected {ageMin} - {ageMax} age bracket without AI expansion.
                  </p>
                </div>
              </div>
            </div>

            {/* Device Targeting */}
            <div className="space-y-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                Device Targeting
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: "all", label: "All Devices", icon: Layers, desc: "Mobile & Desktop" },
                  { id: "mobile", label: "Mobile Only", icon: Smartphone, desc: "Smartphones & Tablets" },
                  { id: "desktop", label: "Desktop Only", icon: Monitor, desc: "Desktops & Laptops" },
                ].map((d) => {
                  const IconComp = d.icon;
                  const isSelected = deviceSelection === d.id;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setDeviceSelection(d.id as any)}
                      className={`p-2.5 rounded-xl border text-left cursor-pointer transition-all ${
                        isSelected
                          ? "bg-emerald-50 border-emerald-600 text-emerald-950 shadow-2xs"
                          : "bg-white border-slate-200 text-slate-700 hover:border-slate-300"
                      }`}
                    >
                      <div className="flex items-center gap-2 mb-0.5">
                        <IconComp
                          className={`w-3.5 h-3.5 ${
                            isSelected ? "text-emerald-600" : "text-slate-400"
                          }`}
                        />
                        <span className="text-xs font-bold">{d.label}</span>
                      </div>
                      <p className="text-[10px] text-slate-400 truncate">{d.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Placements & Delivery Channels */}
            <div className="space-y-4 pt-2 border-t border-slate-100">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                  Placements & Delivery Channels
                </label>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Choose where Meta serves your Click-to-WhatsApp ad across apps and positions.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div
                  onClick={() => setPlacementType("AUTOMATIC")}
                  className={`p-3.5 rounded-2xl border-2 cursor-pointer transition-all ${
                    placementType === "AUTOMATIC"
                      ? "border-emerald-600 bg-emerald-50/50 shadow-2xs"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      <LayoutGrid className="w-3.5 h-3.5 text-emerald-600" />
                      Advantage+ Placements
                    </span>
                    <span
                      className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                        placementType === "AUTOMATIC"
                          ? "border-emerald-600 bg-emerald-600 text-white"
                          : "border-slate-300"
                      }`}
                    >
                      {placementType === "AUTOMATIC" && (
                        <div className="w-1.5 h-1.5 rounded-full bg-white" />
                      )}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    Recommended. Automatically maximizes your budget across Facebook, Instagram, and Messenger feeds, stories, and reels for highest conversion.
                  </p>
                </div>

                <div
                  onClick={() => setPlacementType("MANUAL")}
                  className={`p-3.5 rounded-2xl border-2 cursor-pointer transition-all ${
                    placementType === "MANUAL"
                      ? "border-emerald-600 bg-emerald-50/50 shadow-2xs"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      <Sliders className="w-3.5 h-3.5 text-emerald-600" />
                      Manual Placements
                    </span>
                    <span
                      className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                        placementType === "MANUAL"
                          ? "border-emerald-600 bg-emerald-600 text-white"
                          : "border-slate-300"
                      }`}
                    >
                      {placementType === "MANUAL" && (
                        <div className="w-1.5 h-1.5 rounded-full bg-white" />
                      )}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    Total user control. Select exact platforms (Facebook, Instagram, Messenger) and specific positions.
                  </p>
                </div>
              </div>

              {/* Granular Position Checkboxes when MANUAL is active */}
              {placementType === "MANUAL" && (
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                      Platforms & Positions
                    </span>
                    <span className="text-[11px] text-slate-500 font-medium">
                      Select target surfaces
                    </span>
                  </div>

                  {/* Facebook */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={publisherPlatforms.includes("facebook")}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setPublisherPlatforms([...publisherPlatforms, "facebook"]);
                              if (facebookPositions.length === 0) {
                                setFacebookPositions([
                                  "feed",
                                  "story",
                                  "facebook_reels",
                                  "marketplace",
                                  "search",
                                ]);
                              }
                            } else {
                              setPublisherPlatforms(
                                publisherPlatforms.filter((p) => p !== "facebook")
                              );
                            }
                          }}
                          className="rounded-sm text-emerald-600 focus:ring-emerald-500 w-4 h-4"
                        />
                        <span className="text-xs font-bold text-slate-900">Facebook</span>
                      </label>
                      {publisherPlatforms.includes("facebook") && (
                        <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                          {facebookPositions.length} positions active
                        </span>
                      )}
                    </div>

                    {publisherPlatforms.includes("facebook") && (
                      <div className="pl-6 grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {[
                          { id: "feed", label: "Feeds & Video Feeds" },
                          { id: "story", label: "Stories" },
                          { id: "facebook_reels", label: "Reels" },
                          { id: "marketplace", label: "Marketplace" },
                          { id: "right_hand_column", label: "Right Column (Desktop)" },
                          { id: "search", label: "Search Results" },
                        ].map((pos) => (
                          <label
                            key={pos.id}
                            className="flex items-center gap-2 cursor-pointer text-xs text-slate-600 hover:text-slate-900"
                          >
                            <input
                              type="checkbox"
                              checked={facebookPositions.includes(pos.id)}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setFacebookPositions([...facebookPositions, pos.id]);
                                  if (!publisherPlatforms.includes("facebook")) {
                                    setPublisherPlatforms([...publisherPlatforms, "facebook"]);
                                  }
                                } else {
                                  setFacebookPositions(
                                    facebookPositions.filter((p) => p !== pos.id)
                                  );
                                }
                              }}
                              className="rounded-sm text-emerald-600 focus:ring-emerald-500 w-3.5 h-3.5"
                            />
                            <span>{pos.label}</span>
                          </label>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Instagram */}
                  <div className="space-y-2.5 pt-2 border-t border-slate-200">
                    <div className="flex items-center justify-between">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={publisherPlatforms.includes("instagram")}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setPublisherPlatforms([...publisherPlatforms, "instagram"]);
                              if (instagramPositions.length === 0) {
                                setInstagramPositions(["stream", "story", "reels", "explore"]);
                              }
                            } else {
                              setPublisherPlatforms(
                                publisherPlatforms.filter((p) => p !== "instagram")
                              );
                            }
                          }}
                          className="rounded-sm text-emerald-600 focus:ring-emerald-500 w-4 h-4"
                        />
                        <span className="text-xs font-bold text-slate-900">Instagram</span>
                      </label>
                      {publisherPlatforms.includes("instagram") && (
                        <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                          {instagramPositions.length} positions active
                        </span>
                      )}
                    </div>

                    {publisherPlatforms.includes("instagram") && (
                      <div className="pl-6 grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {[
                          { id: "stream", label: "Instagram Feed" },
                          { id: "story", label: "Stories" },
                          { id: "reels", label: "Reels" },
                          { id: "explore", label: "Explore" },
                          { id: "explore_home", label: "Explore Grid" },
                        ].map((pos) => (
                          <label
                            key={pos.id}
                            className="flex items-center gap-2 cursor-pointer text-xs text-slate-600 hover:text-slate-900"
                          >
                            <input
                              type="checkbox"
                              checked={instagramPositions.includes(pos.id)}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setInstagramPositions([...instagramPositions, pos.id]);
                                  if (!publisherPlatforms.includes("instagram")) {
                                    setPublisherPlatforms([...publisherPlatforms, "instagram"]);
                                  }
                                } else {
                                  setInstagramPositions(
                                    instagramPositions.filter((p) => p !== pos.id)
                                  );
                                }
                              }}
                              className="rounded-sm text-emerald-600 focus:ring-emerald-500 w-3.5 h-3.5"
                            />
                            <span>{pos.label}</span>
                          </label>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Messenger */}
                  <div className="space-y-2.5 pt-2 border-t border-slate-200">
                    <div className="flex items-center justify-between">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={publisherPlatforms.includes("messenger")}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setPublisherPlatforms([...publisherPlatforms, "messenger"]);
                              if (messengerPositions.length === 0) {
                                setMessengerPositions(["messenger_home", "story"]);
                              }
                            } else {
                              setPublisherPlatforms(
                                publisherPlatforms.filter((p) => p !== "messenger")
                              );
                            }
                          }}
                          className="rounded-sm text-emerald-600 focus:ring-emerald-500 w-4 h-4"
                        />
                        <span className="text-xs font-bold text-slate-900">Messenger</span>
                      </label>
                      {publisherPlatforms.includes("messenger") && (
                        <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                          {messengerPositions.length} positions active
                        </span>
                      )}
                    </div>

                    {publisherPlatforms.includes("messenger") && (
                      <div className="pl-6 grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {[
                          { id: "messenger_home", label: "Chats / Inbox" },
                          { id: "story", label: "Stories" },
                        ].map((pos) => (
                          <label
                            key={pos.id}
                            className="flex items-center gap-2 cursor-pointer text-xs text-slate-600 hover:text-slate-900"
                          >
                            <input
                              type="checkbox"
                              checked={messengerPositions.includes(pos.id)}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setMessengerPositions([...messengerPositions, pos.id]);
                                  if (!publisherPlatforms.includes("messenger")) {
                                    setPublisherPlatforms([...publisherPlatforms, "messenger"]);
                                  }
                                } else {
                                  setMessengerPositions(
                                    messengerPositions.filter((p) => p !== pos.id)
                                  );
                                }
                              }}
                              className="rounded-sm text-emerald-600 focus:ring-emerald-500 w-3.5 h-3.5"
                            />
                            <span>{pos.label}</span>
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* STEP 3: CREATIVE & COPYWRITING */}
        {currentStep === 3 && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-7 space-y-5">
              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Ad Headline <span className="text-rose-500">*</span>
                  </label>
                  <span
                    className={`text-[10px] font-mono ${
                      headline.length > 40 ? "text-rose-500 font-bold" : "text-slate-400"
                    }`}
                  >
                    {headline.length}/40
                  </span>
                </div>
                <input
                  type="text"
                  maxLength={50}
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  placeholder="e.g. Chat with us on WhatsApp for 20% Off"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-hidden"
                />
              </div>

              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Primary Text Copy <span className="text-rose-500">*</span>
                  </label>
                  <span
                    className={`text-[10px] font-mono ${
                      primaryText.length > 125 ? "text-amber-500 font-bold" : "text-slate-400"
                    }`}
                  >
                    {primaryText.length}/125
                  </span>
                </div>
                <textarea
                  rows={3}
                  value={primaryText}
                  onChange={(e) => setPrimaryText(e.target.value)}
                  placeholder="e.g. Upgrade your home energy with clean solar power. Tap below to speak with an expert immediately on WhatsApp!"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-hidden resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Description / Subtitle (Optional)
                </label>
                <input
                  type="text"
                  maxLength={40}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g. Instant responses • 0 hidden fees"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                  Ad Banner Image <span className="text-rose-500">*</span>
                </label>

                {previewUrl || imageUrl ? (
                  <div className="flex items-center gap-3 p-3.5 rounded-2xl border border-slate-200 bg-slate-50/80">
                    <img
                      src={previewUrl || imageUrl}
                      alt="Creative preview"
                      className="w-16 h-16 rounded-xl object-cover border border-slate-200 shadow-2xs shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold text-slate-900 truncate">
                        {imageFile?.name || (imageUrl ? "External Image URL" : "Ad Creative Image")}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {uploadingImage
                          ? "Staging image & transmitting to Meta..."
                          : uploadedImageHash
                          ? `Meta Library Hash: ${uploadedImageHash.slice(0, 14)}...`
                          : imageUrl || "Ready to upload"}
                      </p>
                      {uploadedImageHash && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600 mt-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Ready for Meta Ad Publishing
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={handleRemoveImage}
                      disabled={uploadingImage}
                      className="p-2 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-xl transition cursor-pointer disabled:opacity-50"
                      title="Remove image"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row gap-3 items-start">
                    <label className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-dashed border-emerald-400 bg-emerald-50/70 text-emerald-800 hover:bg-emerald-100 text-xs font-semibold cursor-pointer transition-all">
                      {uploadingImage ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Upload className="w-4 h-4" />
                      )}
                      <span>{uploadingImage ? "Uploading to Meta..." : "Upload Creative Image"}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/gif"
                        onChange={handleFileUpload}
                        className="hidden"
                      />
                    </label>
                    <span className="text-xs text-slate-400 self-center">or</span>
                    <input
                      type="url"
                      value={imageUrl}
                      onChange={(e) => {
                        const val = e.target.value;
                        setImageUrl(val);
                        setPreviewUrl(val);
                        setUploadedImageHash(null);
                      }}
                      placeholder="https://example.com/banner.jpg"
                      className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-xs text-slate-900 outline-hidden"
                    />
                  </div>
                )}
                <p className="text-[11px] text-slate-400 mt-1.5">
                  Recommended: 1080×1080px (1:1 square) or 1200×628px. Max size: 30MB (JPG, PNG, WEBP).
                </p>
              </div>
            </div>

            {/* Live Facebook / Instagram Feed Mockup */}
            <div className="lg:col-span-5 flex flex-col items-center justify-center">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
                Meta Newsfeed Ad Preview
              </span>
              <div className="w-[300px] bg-white rounded-2xl shadow-md border border-slate-200 overflow-hidden text-xs">
                {/* Post Header */}
                <div className="p-3 flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-emerald-600 text-white font-bold flex items-center justify-center text-xs uppercase">
                    {businessName.slice(0, 2)}
                  </div>
                  <div>
                    <span className="font-bold text-slate-900 block leading-tight">
                      {businessName}
                    </span>
                    <span className="text-[10px] text-slate-400">Sponsored • 🌐</span>
                  </div>
                </div>

                {/* Post Text */}
                <p className="px-3 pb-2 text-slate-800 text-[11px] leading-relaxed line-clamp-3">
                  {primaryText || "Your compelling ad copy will display here on Facebook and Instagram feeds."}
                </p>

                {/* Banner Image */}
                <div className="w-full h-44 bg-slate-100 flex items-center justify-center overflow-hidden relative">
                  {previewUrl || imageUrl ? (
                    <img src={previewUrl || imageUrl} alt="Ad creative preview" className="w-full h-full object-cover" />
                  ) : (
                    <div className="flex flex-col items-center text-slate-400 gap-1">
                      <ImageIcon className="w-8 h-8 opacity-40" />
                      <span className="text-[11px]">Upload creative banner</span>
                    </div>
                  )}
                </div>

                {/* Bottom CTA Bar */}
                <div className="p-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
                  <div className="max-w-[170px]">
                    <span className="text-[9px] uppercase tracking-wider font-semibold text-slate-400 block">
                      WHATSAPP
                    </span>
                    <span className="font-bold text-[11px] text-slate-900 truncate block">
                      {headline || "Chat on WhatsApp"}
                    </span>
                  </div>
                  <div className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold text-[10px] flex items-center gap-1 shadow-2xs">
                    <span>Send Message</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* STEP 4: WHATSAPP WELCOME EXPERIENCE */}
        {currentStep === 4 && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7 space-y-6">
              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Greeting Message <span className="text-rose-500">*</span>
                  </label>
                  <span
                    className={`text-[10px] font-mono ${
                      greetingText.length > 300 ? "text-rose-500 font-bold" : "text-slate-400"
                    }`}
                  >
                    {greetingText.length}/300
                  </span>
                </div>
                <textarea
                  rows={3}
                  value={greetingText}
                  onChange={(e) => setGreetingText(e.target.value)}
                  placeholder="Greeting shown as soon as customer opens the chat..."
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-hidden resize-none"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Supports dynamic placeholders: <code className="text-emerald-700 font-mono">{"{{user_first_name}}"}</code>
                </p>
              </div>

              {/* Mode Toggle */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                  Customer Input Experience
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setWelcomeType("autofill")}
                    className={`p-3 rounded-2xl border text-left cursor-pointer transition-all ${
                      welcomeType === "autofill"
                        ? "border-emerald-500 bg-emerald-50/60 ring-2 ring-emerald-500/20"
                        : "border-slate-200 hover:border-slate-300 bg-white"
                    }`}
                  >
                    <span className="font-bold text-xs text-slate-900 block">
                      Autofill Greeting
                    </span>
                    <span className="text-[11px] text-slate-500 mt-0.5 block">
                      Customer input bar is pre-filled with text they can send with 1 tap.
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setWelcomeType("ice_breakers")}
                    className={`p-3 rounded-2xl border text-left cursor-pointer transition-all ${
                      welcomeType === "ice_breakers"
                        ? "border-emerald-500 bg-emerald-50/60 ring-2 ring-emerald-500/20"
                        : "border-slate-200 hover:border-slate-300 bg-white"
                    }`}
                  >
                    <span className="font-bold text-xs text-slate-900 block">
                      Interactive Icebreakers
                    </span>
                    <span className="text-[11px] text-slate-500 mt-0.5 block">
                      Up to 4 quick action pills customer can tap to immediately trigger queries.
                    </span>
                  </button>
                </div>
              </div>

              {/* Mode A: Autofill Content Input */}
              {welcomeType === "autofill" && (
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="text-xs font-bold uppercase tracking-wider text-slate-700">
                      Pre-filled Customer Message
                    </label>
                    <span className="text-[10px] font-mono text-slate-400">{autofillContent.length}/300</span>
                  </div>
                  <input
                    type="text"
                    maxLength={300}
                    value={autofillContent}
                    onChange={(e) => setAutofillContent(e.target.value)}
                    placeholder="e.g. Hi! I want to get a free estimate for my home."
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-hidden"
                  />
                </div>
              )}

              {/* Mode B: Icebreakers List */}
              {welcomeType === "ice_breakers" && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold uppercase tracking-wider text-slate-700">
                      Icebreaker Buttons ({icebreakers.length}/4)
                    </label>
                    {icebreakers.length < 4 && (
                      <button
                        type="button"
                        onClick={addIcebreaker}
                        className="text-xs text-emerald-700 hover:text-emerald-800 font-semibold flex items-center gap-1 hover:underline cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" /> Add Question
                      </button>
                    )}
                  </div>

                  <div className="space-y-2.5">
                    {icebreakers.map((ib, index) => (
                      <div
                        key={index}
                        className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold text-slate-700">#{index + 1} Question Title</span>
                          {icebreakers.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removeIcebreaker(index)}
                              className="text-slate-400 hover:text-rose-500 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                        <input
                          type="text"
                          maxLength={80}
                          value={ib.title}
                          onChange={(e) => updateIcebreaker(index, "title", e.target.value)}
                          placeholder="Button label shown to user (max 80 chars)"
                          className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs text-slate-900 outline-hidden"
                        />
                        <input
                          type="text"
                          maxLength={300}
                          value={ib.response || ""}
                          onChange={(e) => updateIcebreaker(index, "response", e.target.value)}
                          placeholder="Optional: Full message sent when tapped (defaults to title)"
                          className="w-full px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-[11px] text-slate-600 outline-hidden"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Interactive WhatsApp Mockup Preview */}
            <div className="lg:col-span-5 flex justify-center sticky top-6">
              <WhatsAppPhoneMockup
                businessName={businessName}
                businessPhone={businessPhone}
                greetingText={greetingText}
                mode={welcomeType}
                autofillContent={autofillContent}
                icebreakers={icebreakers}
              />
            </div>
          </div>
        )}
      </div>

      {/* Footer Navigation Bar */}
      <div className="bg-slate-50 p-4 px-6 border-t border-slate-200 flex items-center justify-between">
        <button
          type="button"
          disabled={currentStep === 1 || submitting}
          onClick={handleBack}
          className={`flex items-center gap-1 text-xs font-semibold px-4 py-2 rounded-xl border transition-all ${
            currentStep === 1
              ? "opacity-40 cursor-not-allowed border-slate-200 text-slate-400"
              : "border-slate-300 hover:bg-white text-slate-700 cursor-pointer"
          }`}
        >
          <ChevronLeft className="w-4 h-4" /> Back
        </button>

        {currentStep < 4 ? (
          <button
            type="button"
            onClick={handleNext}
            className="flex items-center gap-1.5 text-xs font-bold px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white shadow-md shadow-emerald-600/20 cursor-pointer transition-all active:scale-[0.98]"
          >
            Continue <ChevronRight className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            disabled={submitting}
            onClick={handleSubmit}
            className="flex items-center gap-2 text-xs font-bold px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white shadow-md shadow-emerald-600/20 cursor-pointer transition-all active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Publishing to Meta Ads...
              </>
            ) : (
              <>
                <Rocket className="w-4 h-4" />
                Launch Campaign on Meta
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );
}
