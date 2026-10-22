"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  Megaphone,
  Users,
  Rocket,
  LayoutGrid,
  Target,
  CreditCard,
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
  ShoppingBag,
  ExternalLink,
  WhatsAppGlyph,
  Sparkles,
} from "./icons";
import { WhatsAppPhoneMockup } from "./WhatsAppPhoneMockup";
import { type MetaGeoLocationResult } from "@/lib/meta/targeting-search";
import {
  type WhatsAppConversionModality,
  type MetaCampaignObjective,
} from "@/lib/meta/ads-orchestrator";
import {
  getSupportedCallToActions,
  getDefaultCallToAction,
  getCallToActionLabel,
} from "@/lib/meta/ads-classification";
import { getCurrencySymbol } from "@/lib/meta/ads-currency";

export interface CarouselCardWizardItem {
  id: string;
  headline: string;
  description: string;
  imageUrl: string;
  imageHash?: string;
}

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
  accountCurrency?: string;
  onSuccess: (newAd: any) => void;
  onCancel: () => void;
}

export function AdCreationWizard({
  businessName = "Your Business",
  businessPhone,
  isWhatsAppConnected = true,
  accountCurrency = "USD",
  onSuccess,
  onCancel,
}: AdCreationWizardProps) {
  const [currentStep, setCurrentStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const initialCurrency = (accountCurrency || "USD").toUpperCase();

  // Step 1: Campaign info (ODAX Objectives & Budget)
  const [objective, setObjective] = useState<MetaCampaignObjective>("OUTCOME_ENGAGEMENT");
  const [campaignName, setCampaignName] = useState("");
  const [currency, setCurrency] = useState(initialCurrency);
  const [dailyBudgetDollars, setDailyBudgetDollars] = useState(
    initialCurrency === "INR" ? 500 : 20
  );

  useEffect(() => {
    if (accountCurrency) {
      const normalized = accountCurrency.toUpperCase();
      setCurrency(normalized);
      if (normalized === "INR") {
        setDailyBudgetDollars((prev) => (prev < 100 ? 500 : prev));
      }
    }
  }, [accountCurrency]);

  // Step 2: Dynamic Ad Set & WhatsApp Conversion Modality
  const [conversionModality, setConversionModality] = useState<WhatsAppConversionModality>("CLICK_TO_WHATSAPP");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [ctaType, setCtaType] = useState<string>("WHATSAPP_MESSAGE");

  // Step 2: Audience & Placements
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
    "explore_home",
  ]);
  const [messengerPositions, setMessengerPositions] = useState<string[]>([
    "messenger_home",
    "story",
  ]);
  const [deviceSelection, setDeviceSelection] = useState<"all" | "mobile" | "desktop">("all");

  // Step 3: Creative, Copywriting & Welcome Experience
  const [headline, setHeadline] = useState("");
  const [primaryText, setPrimaryText] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [previewUrl, setPreviewUrl] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadedImageHash, setUploadedImageHash] = useState<string | null>(null);

  // Format: Single Image vs Multi-Image Carousel
  const [creativeFormat, setCreativeFormat] = useState<"single" | "carousel">("single");

  // Carousel Cards (Multiple Images: 2 to 10)
  const [carouselCards, setCarouselCards] = useState<CarouselCardWizardItem[]>([
    { id: "c-1", headline: "Product / Service 1", description: "Chat to learn more", imageUrl: "", imageHash: "" },
    { id: "c-2", headline: "Product / Service 2", description: "Special discounts", imageUrl: "", imageHash: "" },
  ]);
  const [activePreviewCardIndex, setActivePreviewCardIndex] = useState(0);
  const [isBatchUploading, setIsBatchUploading] = useState(false);
  const [uploadingCardIndex, setUploadingCardIndex] = useState<number | null>(null);
  const batchFileInputRef = useRef<HTMLInputElement | null>(null);

  const [previewTab, setPreviewTab] = useState<"ad_card" | "whatsapp_chat">("ad_card");
  const [submissionStatus, setSubmissionStatus] = useState<"idle" | "submitting" | "success" | "error">("idle");
  const [submissionStage, setSubmissionStage] = useState<number>(0);
  const [submissionError, setSubmissionError] = useState<string | null>(null);
  const [createdAdResult, setCreatedAdResult] = useState<any | null>(null);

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
        const contentType = res.headers.get("content-type") || "";
        const data = contentType.includes("application/json")
          ? await res.json().catch(() => null)
          : null;
        if (isMounted && data?.success) {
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
        const contentType = res.headers.get("content-type") || "";
        const data = contentType.includes("application/json")
          ? await res.json().catch(() => null)
          : null;
        if (data?.success && Array.isArray(data.locations)) {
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

      const contentType = res.headers.get("content-type") || "";
      const data = contentType.includes("application/json")
        ? await res.json().catch(() => null)
        : null;

      if (!res.ok || !data?.success) {
        throw new Error(
          data?.error ||
          (res.status === 401
            ? "Your session has expired. Please log in again."
            : `Failed to upload image to Meta Ad library (Error ${res.status}).`)
        );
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
      const newCards: CarouselCardWizardItem[] = [];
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
        const hasExistingRealImages = carouselCards.some((c) => c.imageUrl || c.imageHash);
        if (!hasExistingRealImages && newCards.length >= 2) {
          setCarouselCards(newCards);
        } else {
          setCarouselCards((prev) => [...prev, ...newCards].slice(0, 10));
        }
      }
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : "Failed to batch upload carousel images.");
    } finally {
      setIsBatchUploading(false);
      if (batchFileInputRef.current) {
        batchFileInputRef.current.value = "";
      }
    }
  };

  // Individual Card Image Upload
  const handleCardSingleUpload = async (index: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 30 * 1024 * 1024) {
      setErrorMessage("Image file exceeds the 30MB limit.");
      return;
    }

    setUploadingCardIndex(index);
    setErrorMessage(null);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/whatsapp/ads/upload-media", {
        method: "POST",
        body: formData,
      });

      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || `Upload failed (Status ${res.status})`);
      }

      const cardUrl = data.stagedUrl || data.url;
      setCarouselCards((prev) =>
        prev.map((c, i) =>
          i === index
            ? { ...c, imageUrl: cardUrl, imageHash: data.hash }
            : c
        )
      );
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : "Failed to upload image for card.");
    } finally {
      setUploadingCardIndex(null);
    }
  };

  const handleAddCarouselCard = () => {
    if (carouselCards.length >= 10) return;
    const nextIdx = carouselCards.length + 1;
    setCarouselCards([
      ...carouselCards,
      {
        id: `c-${Date.now()}`,
        headline: `Feature ${nextIdx}`,
        description: "Chat with us",
        imageUrl: "",
        imageHash: "",
      },
    ]);
  };

  const handleRemoveCarouselCard = (index: number) => {
    if (carouselCards.length <= 2) {
      setErrorMessage("Meta Carousel ads strictly require at least 2 cards.");
      return;
    }
    const updated = carouselCards.filter((_, i) => i !== index);
    setCarouselCards(updated);
    if (activePreviewCardIndex >= updated.length) {
      setActivePreviewCardIndex(Math.max(0, updated.length - 1));
    }
  };

  const handleUpdateCarouselCard = (
    index: number,
    field: "headline" | "description" | "imageUrl" | "imageHash",
    val: string
  ) => {
    setCarouselCards((prev) =>
      prev.map((c, i) => (i === index ? { ...c, [field]: val } : c))
    );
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

  const getObjectiveLabel = (obj: MetaCampaignObjective) => {
    switch (obj) {
      case "OUTCOME_ENGAGEMENT":
        return "Engagement";
      case "OUTCOME_LEADS":
        return "Leads";
      case "OUTCOME_SALES":
        return "Sales";
      case "OUTCOME_TRAFFIC":
        return "Traffic";
      case "OUTCOME_AWARENESS":
        return "Awareness";
      default:
        return "Marketing";
    }
  };

  const handleObjectiveSelect = (newObj: MetaCampaignObjective) => {
    setObjective(newObj);
    const dateStr = new Date().toISOString().split("T")[0];
    const newSuggestedName = `[WhatsApp] ${getObjectiveLabel(newObj)} Campaign - ${dateStr}`;
    if (!campaignName || campaignName.startsWith("[WhatsApp]")) {
      setCampaignName(newSuggestedName);
    }

    if (newObj === "OUTCOME_TRAFFIC") {
      setConversionModality("WEBSITE_TO_WHATSAPP");
      setCtaType(getDefaultCallToAction("OUTCOME_TRAFFIC", "WEBSITE_TO_WHATSAPP"));
    } else if (newObj === "OUTCOME_AWARENESS") {
      setConversionModality("WHATSAPP_STATUS");
      setCtaType(getDefaultCallToAction("OUTCOME_AWARENESS", "WHATSAPP_STATUS"));
    } else {
      setConversionModality("CLICK_TO_WHATSAPP");
      setCtaType(getDefaultCallToAction(newObj, "CLICK_TO_WHATSAPP"));
    }
  };

  useEffect(() => {
    if (!campaignName) {
      const dateStr = new Date().toISOString().split("T")[0];
      setCampaignName(`[WhatsApp] Engagement Campaign - ${dateStr}`);
    }
  }, []);

  // Validation before proceeding (3 Steps)
  const validateStep = (step: number) => {
    setErrorMessage(null);
    const isINR = currency === "INR";
    const minBudget = isINR ? 100 : 1;
    const currSymbol = getCurrencySymbol(currency);

    if (step === 1) {
      if (!campaignName.trim()) {
        setErrorMessage("Please enter a campaign name.");
        return false;
      }
      if (dailyBudgetDollars < minBudget) {
        setErrorMessage(`Daily budget must be at least ${currSymbol}${minBudget} for ${currency} ad accounts.`);
        return false;
      }
    }
    if (step === 2) {
      if (conversionModality === "WEBSITE_TO_WHATSAPP") {
        if (!websiteUrl.trim()) {
          setErrorMessage("Please enter a destination website landing page URL for Website to WhatsApp ads.");
          return false;
        }
        if (!/^https?:\/\//i.test(websiteUrl.trim())) {
          setErrorMessage("Website URL must start with http:// or https://");
          return false;
        }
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
      if (creativeFormat === "single") {
        if (!headline.trim()) {
          setErrorMessage("Please provide an ad headline.");
          return false;
        }
        if (headline.length > 40) {
          setErrorMessage("Headline must be 40 characters or fewer for optimal Meta feed delivery.");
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
      } else {
        // Multi-image Carousel validation (2 to 10 cards)
        if (carouselCards.length < 2 || carouselCards.length > 10) {
          setErrorMessage("Meta Carousel ads strictly require between 2 and 10 image cards.");
          return false;
        }
        for (let i = 0; i < carouselCards.length; i++) {
          const card = carouselCards[i];
          if (!card.headline.trim()) {
            setErrorMessage(`Carousel card #${i + 1} requires a headline.`);
            return false;
          }
          if (card.headline.length > 40) {
            setErrorMessage(`Carousel card #${i + 1} headline exceeds 40 characters limit.`);
            return false;
          }
          if (!card.imageUrl && !card.imageHash) {
            setErrorMessage(`Carousel card #${i + 1} requires an image. Please upload an image or provide a URL.`);
            return false;
          }
        }
        if (isBatchUploading || uploadingCardIndex !== null) {
          setErrorMessage("Please wait for all carousel images to finish uploading.");
          return false;
        }
      }

      if (!primaryText.trim()) {
        setErrorMessage("Please provide primary ad text copy.");
        return false;
      }
      if (conversionModality !== "WEBSITE_TO_WHATSAPP") {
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
    }
    return true;
  };

  const handleNext = () => {
    if (validateStep(currentStep)) {
      setCurrentStep((prev) => Math.min(prev + 1, 3));
    }
  };

  const handleBack = () => {
    setErrorMessage(null);
    setCurrentStep((prev) => Math.max(prev - 1, 1));
  };

  // Submit to Meta Marketing API
  const handleSubmit = async () => {
    if (!validateStep(3)) return;

    if (!isWhatsAppConnected && !businessPhone && conversionModality !== "WEBSITE_TO_WHATSAPP") {
      setErrorMessage(
        "Click to WhatsApp ads require an active WhatsApp Business number. Please connect WhatsApp in your settings before publishing campaigns."
      );
      return;
    }

    setSubmitting(true);
    setSubmissionStatus("submitting");
    setSubmissionStage(1); // Stage 1: Media Asset Processing
    setSubmissionError(null);
    setErrorMessage(null);

    // Staged progression indicators across the 5 creation steps
    const timer1 = setTimeout(() => setSubmissionStage(2), 600);  // Stage 2: Welcome Experience
    const timer2 = setTimeout(() => setSubmissionStage(3), 1400); // Stage 3: Campaign Instantiation
    const timer3 = setTimeout(() => setSubmissionStage(4), 2200); // Stage 4: Ad Set Binding
    const timer4 = setTimeout(() => setSubmissionStage(5), 3000); // Stage 5: Creative Assembly & Ad Launch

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

      const computedOptimizationGoal =
        objective === "OUTCOME_AWARENESS"
          ? "REACH"
          : objective === "OUTCOME_TRAFFIC" || conversionModality === "WEBSITE_TO_WHATSAPP"
          ? "LINK_CLICKS"
          : "CONVERSATIONS";

      const resolvedObjective =
        conversionModality === "WEBSITE_TO_WHATSAPP" && objective === "OUTCOME_ENGAGEMENT"
          ? "OUTCOME_TRAFFIC"
          : objective;

      const payload = {
        campaignName: campaignName.trim(),
        objective: resolvedObjective,
        conversionModality,
        conversionType: conversionModality,
        optimizationGoal: computedOptimizationGoal,
        websiteUrl: conversionModality === "WEBSITE_TO_WHATSAPP" ? websiteUrl.trim() : undefined,
        ctaType: ctaType || getDefaultCallToAction(resolvedObjective, conversionModality),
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
        headline:
          creativeFormat === "carousel"
            ? (headline.trim() || carouselCards[0]?.headline || "Chat on WhatsApp")
            : headline.trim(),
        primaryText: primaryText.trim(),
        description: description.trim() || undefined,
        imageUrl:
          creativeFormat === "carousel"
            ? (carouselCards[0]?.imageUrl && !carouselCards[0].imageUrl.startsWith("blob:") ? carouselCards[0].imageUrl : undefined)
            : (!uploadedImageHash && imageUrl && !imageUrl.startsWith("blob:") ? imageUrl : undefined),
        imageHash:
          creativeFormat === "carousel"
            ? (carouselCards[0]?.imageHash || undefined)
            : (uploadedImageHash || undefined),
        carouselCards:
          creativeFormat === "carousel"
            ? carouselCards.map((c) => ({
                headline: c.headline.trim() || headline.trim(),
                description: c.description?.trim() || undefined,
                imageUrl: c.imageUrl && !c.imageUrl.startsWith("blob:") ? c.imageUrl.trim() : undefined,
                imageHash: c.imageHash?.trim() || undefined,
              }))
            : undefined,
        welcomeMessage:
          conversionModality !== "WEBSITE_TO_WHATSAPP"
            ? {
                type: welcomeType,
                greetingText: greetingText.trim(),
                autofillContent: autofillContent.trim(),
                icebreakers: icebreakers.map((ib) => ({
                  title: ib.title.trim(),
                  response: (ib.response || ib.title).trim(),
                })),
              }
            : undefined,
        status: "PAUSED", // Safe default so ad doesn't immediately consume budget before review
      };

      const res = await fetch("/api/whatsapp/ads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const contentType = res.headers.get("content-type") || "";
      let data: any = null;
      if (contentType.includes("application/json")) {
        try {
          data = await res.json();
        } catch {
          data = null;
        }
      }

      if (!res.ok || !data?.success) {
        const errorMsg =
          data?.error ||
          (res.status === 401
            ? "Your session has expired. Please log in again to continue."
            : res.status === 403
            ? "Permission denied: Business access required."
            : `Failed to create Meta Click to WhatsApp Ad (Error ${res.status}).`);
        throw new Error(errorMsg);
      }

      clearTimeout(timer1);
      clearTimeout(timer2);
      clearTimeout(timer3);
      clearTimeout(timer4);
      setSubmissionStage(5); // Stage 5: Completed
      setCreatedAdResult(data.ad);
      setSubmissionStatus("success");
    } catch (err: any) {
      clearTimeout(timer1);
      clearTimeout(timer2);
      clearTimeout(timer3);
      clearTimeout(timer4);
      console.error("Ad creation error:", err);
      const translatedMsg = err.message || "An unexpected error occurred while publishing your ad.";
      setSubmissionError(translatedMsg);
      setErrorMessage(translatedMsg);
      setSubmissionStatus("error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden animate-in fade-in-50 duration-300">
      {/* Header with Progress Steps */}
      <div className="bg-slate-50 p-6 border-b border-slate-200">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
              <Megaphone className="w-5 h-5 text-[#008069]" />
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

        {/* Step Indicators (ODAX 3-Tier Hierarchy) */}
        <div className="grid grid-cols-3 gap-3">
          {[
            { num: 1, label: "Campaign Level", sub: "Objective & Budget", icon: Target },
            { num: 2, label: "Ad Set Level", sub: "WhatsApp Modality & Targeting", icon: Users },
            { num: 3, label: "Ad Creative", sub: "Creative & Welcome Flow", icon: ImageIcon },
          ].map((s) => {
            const Icon = s.icon;
            const isActive = currentStep === s.num;
            const isDone = currentStep > s.num;
            return (
              <div
                key={s.num}
                className={`flex items-center gap-2.5 p-3 rounded-xl border transition-all ${
                  isActive
                    ? "bg-emerald-50 border-emerald-500 text-emerald-900 font-semibold shadow-xs"
                    : isDone
                    ? "bg-emerald-50/60 border-emerald-300 text-emerald-800"
                    : "bg-white border-slate-200 text-slate-400"
                }`}
              >
                <div
                  className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                    isActive || isDone
                      ? "bg-[#008069] text-white"
                      : "bg-slate-100 border border-slate-200 text-slate-500"
                  }`}
                >
                  {isDone ? <CheckCircle2 className="w-4 h-4" /> : s.num}
                </div>
                <div className="truncate min-w-0">
                  <span className="text-xs font-bold block truncate">{s.label}</span>
                  <span className="text-[10px] text-slate-500 hidden sm:block truncate">{s.sub}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Global Error Banner */}
      {errorMessage && (
        <div className="m-6 mb-0 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between gap-3 animate-in fade-in-50">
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
        {/* STEP 1: CAMPAIGN LEVEL (Objective -> Name -> Budget & Currency) */}
        {currentStep === 1 && (
          <div className="space-y-6 max-w-3xl">
            {/* 1. Campaign Objective */}
            <div>
              <div className="flex items-center justify-between mb-2.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                  1. Choose a Campaign Objective <span className="text-rose-500">*</span>
                </label>
                <span className="text-xs text-slate-500">Select your campaign goal</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {[
                  {
                    id: "OUTCOME_ENGAGEMENT",
                    title: "Engagement",
                    badge: "Recommended for WhatsApp",
                    desc: "Start direct conversations and chats on WhatsApp",
                    icon: MessageSquare,
                    featured: true,
                  },
                  {
                    id: "OUTCOME_LEADS",
                    title: "Leads",
                    desc: "Collect customer inquiries and contact info",
                    icon: Users,
                  },
                  {
                    id: "OUTCOME_SALES",
                    title: "Sales",
                    desc: "Drive catalog orders and purchase inquiries",
                    icon: ShoppingBag,
                  },
                  {
                    id: "OUTCOME_TRAFFIC",
                    title: "Traffic",
                    desc: "Send visitors to website or chat link",
                    icon: Globe,
                  },
                  {
                    id: "OUTCOME_AWARENESS",
                    title: "Awareness",
                    desc: "Reach new people and build brand visibility",
                    icon: Megaphone,
                  },
                ].map((obj) => {
                  const Icon = obj.icon;
                  const isSelected = objective === obj.id;
                  return (
                    <div
                      key={obj.id}
                      onClick={() => handleObjectiveSelect(obj.id as any)}
                      className={`p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                        obj.featured ? "sm:col-span-2" : ""
                      } ${
                        isSelected
                          ? "border-[#008069] bg-emerald-50/40 shadow-2xs ring-1 ring-[#008069]/30"
                          : "border-slate-200 hover:border-slate-300 hover:bg-slate-50/50 bg-white"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {/* Radio selection indicator */}
                        <div
                          className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                            isSelected
                              ? "border-[#008069] bg-[#008069]"
                              : "border-slate-300 bg-white"
                          }`}
                        >
                          {isSelected && (
                            <div className="w-1.5 h-1.5 rounded-full bg-white" />
                          )}
                        </div>

                        {/* Icon */}
                        <div
                          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                            isSelected
                              ? "bg-emerald-100 text-[#008069]"
                              : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>

                        {/* Text */}
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="font-bold text-xs text-slate-800 leading-snug">
                              {obj.title}
                            </h4>
                            {obj.badge && (
                              <span className="text-[10px] font-semibold text-emerald-800 bg-emerald-100/70 px-2 py-0.5 rounded-full border border-emerald-200">
                                {obj.badge}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 leading-normal mt-0.5">
                            {obj.desc}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 2. Campaign Name */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                  2. Campaign Name <span className="text-rose-500">*</span>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    const dateStr = new Date().toISOString().split("T")[0];
                    setCampaignName(`[WhatsApp] ${getObjectiveLabel(objective)} Campaign - ${dateStr}`);
                  }}
                  className="text-[11px] text-emerald-700 hover:text-emerald-800 font-semibold cursor-pointer"
                >
                  Reset suggested name
                </button>
              </div>
              <input
                type="text"
                placeholder="e.g. [WhatsApp] Engagement Campaign - 2026-09-30"
                value={campaignName}
                onChange={(e) => setCampaignName(e.target.value)}
                className="w-full text-sm font-medium border border-slate-300 rounded-xl px-4 py-2.5 outline-hidden focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition bg-white text-slate-800"
              />
            </div>

            {/* 3. Campaign Budget & Currency */}
            <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                    3. Campaign Daily Budget & Currency
                  </label>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Meta will optimize delivery to maximize results within this daily spend (minimum {currency === "INR" ? "₹100" : `${getCurrencySymbol(currency)}1`}).
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-500 font-medium">Currency:</span>
                  <select
                    value={currency}
                    onChange={(e) => {
                      const newCurr = e.target.value;
                      setCurrency(newCurr);
                      if (newCurr === "INR") {
                        setDailyBudgetDollars((prev) => (prev < 100 ? 500 : prev));
                      } else {
                        setDailyBudgetDollars((prev) => (prev >= 100 ? 20 : prev));
                      }
                    }}
                    className="text-xs font-bold text-slate-800 bg-white border border-slate-300 rounded-xl px-3 py-1.5 shadow-2xs outline-hidden focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="INR">INR (₹)</option>
                    <option value="USD">USD ($)</option>
                    <option value="EUR">EUR (€)</option>
                    <option value="GBP">GBP (£)</option>
                    <option value="AED">AED (AED)</option>
                    <option value="CAD">CAD (CA$)</option>
                    <option value="AUD">AUD (AU$)</option>
                    <option value="SGD">SGD (S$)</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-4 pt-1">
                <div className="flex items-center gap-1 bg-white border border-slate-300 rounded-xl px-4 py-2 shadow-2xs w-full sm:w-auto">
                  <span className="text-base font-bold text-slate-500">
                    {getCurrencySymbol(currency)}
                  </span>
                  <input
                    type="number"
                    min={currency === "INR" ? 100 : 1}
                    max="1000000"
                    value={dailyBudgetDollars}
                    onChange={(e) => setDailyBudgetDollars(Number(e.target.value))}
                    className="w-28 text-base font-bold text-slate-800 outline-hidden"
                  />
                  <span className="text-xs text-slate-400 font-medium">/ day</span>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-xs text-slate-400 font-medium mr-1">Presets:</span>
                  {(currency === "INR" ? [200, 500, 1000, 2500] : [10, 20, 50, 100]).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setDailyBudgetDollars(preset)}
                      className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer transition ${
                        dailyBudgetDollars === preset
                          ? "bg-[#008069] text-white shadow-2xs"
                          : "bg-white border border-slate-200 text-slate-700 hover:border-slate-300"
                      }`}
                    >
                      {getCurrencySymbol(currency)}{preset.toLocaleString()}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* STEP 2: AD SET LEVEL (Objective-Driven Dynamic Setup) */}
        {currentStep === 2 && (
          <div className="space-y-6 max-w-3xl">
            {/* 1. Dynamic Conversion Location & WhatsApp Modality */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                  1. Conversion Location & WhatsApp Modality <span className="text-rose-500">*</span>
                </label>
                <span className="text-[11px] text-emerald-700 font-medium bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                  Conditioned on {getObjectiveLabel(objective)}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {[
                  {
                    id: "CLICK_TO_WHATSAPP" as const,
                    title: "Click to WhatsApp (Direct Chat)",
                    badge: "Direct Messaging",
                    desc: "Ads appear across Feeds & Stories with a 'Send WhatsApp Message' CTA that opens an instant chat thread with your business.",
                    icon: MessageSquare,
                  },
                  {
                    id: "WEBSITE_TO_WHATSAPP" as const,
                    title: "Website to WhatsApp",
                    badge: "Landing Page",
                    desc: "Send high-intent traffic to a dedicated product landing page where visitors convert via your WhatsApp widget or wa.me button.",
                    icon: Globe,
                  },
                  {
                    id: "WHATSAPP_STATUS" as const,
                    title: "WhatsApp Status & Stories Placements",
                    badge: "Immersive 9:16",
                    desc: "Full-screen vertical 9:16 visual ads targeted to the WhatsApp Status tab (Updates) and Instagram/Facebook Stories.",
                    icon: Layers,
                  },
                ]
                  .filter((item) => {
                    if (objective === "OUTCOME_TRAFFIC") {
                      return item.id === "WEBSITE_TO_WHATSAPP" || item.id === "WHATSAPP_STATUS";
                    }
                    if (objective === "OUTCOME_AWARENESS") {
                      return item.id === "WHATSAPP_STATUS" || item.id === "CLICK_TO_WHATSAPP";
                    }
                    if (objective === "OUTCOME_LEADS" || objective === "OUTCOME_SALES") {
                      return item.id === "CLICK_TO_WHATSAPP" || item.id === "WEBSITE_TO_WHATSAPP";
                    }
                    return item.id === "CLICK_TO_WHATSAPP" || item.id === "WHATSAPP_STATUS";
                  })
                  .map((mod) => {
                    const Icon = mod.icon;
                    const isSelected = conversionModality === mod.id;
                    return (
                      <div
                        key={mod.id}
                        onClick={() => {
                          setConversionModality(mod.id);
                          if (mod.id === "WEBSITE_TO_WHATSAPP") {
                            setCtaType(getDefaultCallToAction(objective === "OUTCOME_ENGAGEMENT" ? "OUTCOME_TRAFFIC" : objective, "WEBSITE_TO_WHATSAPP"));
                            if (objective === "OUTCOME_ENGAGEMENT") {
                              setObjective("OUTCOME_TRAFFIC");
                            }
                          } else {
                            setCtaType(getDefaultCallToAction(objective, mod.id));
                          }
                        }}
                        className={`p-4 rounded-xl border-2 cursor-pointer transition-all flex flex-col justify-between ${
                          isSelected
                            ? "border-emerald-500 bg-emerald-50/50 shadow-xs ring-2 ring-emerald-500/20"
                            : "border-slate-200 hover:border-slate-300 bg-white"
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-2">
                            <div className={`p-2 rounded-xl ${isSelected ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-600"}`}>
                              <Icon className="w-4 h-4" />
                            </div>
                            {mod.badge && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
                                {mod.badge}
                              </span>
                            )}
                          </div>
                          <h4 className="font-bold text-xs text-slate-800 leading-snug">{mod.title}</h4>
                          <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">{mod.desc}</p>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>

            {/* 2. Website Landing Page URL (Conditional) */}
            {conversionModality === "WEBSITE_TO_WHATSAPP" && (
              <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-200 space-y-2 animate-in fade-in-50">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold uppercase tracking-wider text-emerald-950 flex items-center gap-1.5">
                    <ExternalLink className="w-3.5 h-3.5 text-emerald-700" />
                    Website Landing Page URL <span className="text-rose-500">*</span>
                  </label>
                  <span className="text-[10px] font-semibold text-emerald-800 bg-emerald-100/70 px-2 py-0.5 rounded-md">
                    Destination URL
                  </span>
                </div>
                <div className="relative">
                  <input
                    type="url"
                    value={websiteUrl}
                    onChange={(e) => setWebsiteUrl(e.target.value)}
                    placeholder="https://yourwebsite.com/product-catalog"
                    className="w-full px-4 py-2.5 rounded-xl border border-emerald-300 bg-white text-xs text-slate-800 placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 outline-hidden"
                  />
                </div>
                <p className="text-[11px] text-emerald-800 leading-normal">
                  Meta will send ad traffic to this landing page. Ensure visitors on this page can tap a floating WhatsApp chat button or <code className="font-mono text-emerald-900 font-semibold">wa.me</code> link to connect with your team.
                </p>
              </div>
            )}

            {/* 3. Performance Goal Informational Card */}
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-3">
              <div className="p-2 rounded-xl bg-white border border-slate-200 text-emerald-600 shrink-0">
                <Target className="w-4 h-4" />
              </div>
              <div className="text-xs text-slate-600">
                <span className="font-bold text-slate-800">
                  Optimization Goal: {
                    objective === "OUTCOME_AWARENESS"
                      ? "Maximize Reach & Impressions (REACH)"
                      : objective === "OUTCOME_TRAFFIC" || conversionModality === "WEBSITE_TO_WHATSAPP"
                      ? "Maximize Link Clicks (LINK_CLICKS)"
                      : "Maximize Conversations (CONVERSATIONS)"
                  }
                </span>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {objective === "OUTCOME_AWARENESS"
                    ? "Meta delivers full-screen vertical ads to the maximum number of unique people across WhatsApp Status, Instagram, and Facebook Stories."
                    : objective === "OUTCOME_TRAFFIC" || conversionModality === "WEBSITE_TO_WHATSAPP"
                    ? "Meta optimizes delivery for high-intent clicks directed to your WhatsApp chat link or product landing page."
                    : "Meta delivers ads to people most likely to start a conversation on WhatsApp. Unlocks Meta's 72-hour zero-fee conversation window!"}
                </p>
              </div>
            </div>

            {/* 4. WhatsApp Status Placement Banner */}
            {conversionModality === "WHATSAPP_STATUS" && (
              <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 flex items-center gap-3 text-xs text-amber-900">
                <Layers className="w-4 h-4 text-amber-600 shrink-0" />
                <div>
                  <span className="font-bold block">WhatsApp Status Placement Active</span>
                  <p className="text-[11px] text-amber-800 mt-0.5">
                    Per Meta API specifications, WhatsApp Status ads are delivered in 9:16 vertical full-screen format alongside Instagram and Facebook Stories.
                  </p>
                </div>
              </div>
            )}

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
                  className="w-full pl-10 pr-4 py-2.5 text-xs rounded-xl border border-slate-300 bg-white text-slate-800 placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-hidden transition"
                />

                {/* Dropdown Suggestions */}
                {showLocationDropdown && locationSearchResults.length > 0 && (
                  <div className="absolute z-20 left-0 right-0 mt-1.5 bg-white rounded-xl shadow-xl border border-slate-200 overflow-hidden max-h-60 overflow-y-auto">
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
                              <span className="font-bold text-slate-800">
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
                            ? "bg-[#008069] border-[#008069] text-white shadow-2xs"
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
                          ? "bg-[#008069] border-[#008069] text-white shadow-2xs"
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
                  Advantage+ vs Manual Targeting
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div
                  onClick={() => setAudienceMode("advantage")}
                  className={`p-3.5 rounded-xl border-2 cursor-pointer transition-all ${
                    audienceMode === "advantage"
                      ? "border-emerald-600 bg-emerald-50/50 shadow-2xs"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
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
                  className={`p-3.5 rounded-xl border-2 cursor-pointer transition-all ${
                    audienceMode === "manual"
                      ? "border-emerald-600 bg-emerald-50/50 shadow-2xs"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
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
                    Strictly limits ad impressions to your selected {ageMin} - {ageMax} age bracket without audience expansion.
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
                  className={`p-3.5 rounded-xl border-2 cursor-pointer transition-all ${
                    placementType === "AUTOMATIC"
                      ? "border-emerald-600 bg-emerald-50/50 shadow-2xs"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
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
                  className={`p-3.5 rounded-xl border-2 cursor-pointer transition-all ${
                    placementType === "MANUAL"
                      ? "border-emerald-600 bg-emerald-50/50 shadow-2xs"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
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
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-4">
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
                        <span className="text-xs font-bold text-slate-800">Facebook</span>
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
                            className="flex items-center gap-2 cursor-pointer text-xs text-slate-600 hover:text-slate-800"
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
                                setInstagramPositions(["stream", "story", "reels", "explore_home"]);
                              }
                            } else {
                              setPublisherPlatforms(
                                publisherPlatforms.filter((p) => p !== "instagram")
                              );
                            }
                          }}
                          className="rounded-sm text-emerald-600 focus:ring-emerald-500 w-4 h-4"
                        />
                        <span className="text-xs font-bold text-slate-800">Instagram</span>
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
                          { id: "explore_home", label: "Explore Grid" },
                        ].map((pos) => (
                          <label
                            key={pos.id}
                            className="flex items-center gap-2 cursor-pointer text-xs text-slate-600 hover:text-slate-800"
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
                        <span className="text-xs font-bold text-slate-800">Messenger</span>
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
                            className="flex items-center gap-2 cursor-pointer text-xs text-slate-600 hover:text-slate-800"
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

        {/* STEP 3: CREATIVE & WHATSAPP WELCOME FLOW */}
        {currentStep === 3 && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Column: Form Settings */}
            <div className="lg:col-span-7 space-y-6">
              {/* 1. Ad Creative & Copywriting */}
              <div className="p-5 rounded-xl bg-white border border-slate-200 shadow-2xs space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2">
                    <div className="p-1.5 rounded-lg bg-emerald-50 text-emerald-600">
                      <ImageIcon className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                        1. Ad Creative & Copywriting
                      </h3>
                      <p className="text-[11px] text-slate-500">
                        Craft the message people see in Facebook and Instagram feeds and stories.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Creative Format Switcher: Single Image vs Multi-Image Carousel */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-700 block">
                    Creative Format
                  </label>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => setCreativeFormat("single")}
                      className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                        creativeFormat === "single"
                          ? "border-emerald-500 bg-emerald-50/70 text-emerald-950 font-bold shadow-2xs ring-1 ring-emerald-500/20"
                          : "border-slate-200 bg-white hover:bg-slate-50 text-slate-700"
                      }`}
                    >
                      <span className="flex items-center gap-1.5 font-bold text-slate-800">
                        <ImageIcon className="w-4 h-4 text-emerald-600" />
                        Single Image
                      </span>
                      <span className="text-[11px] text-slate-500 font-normal block mt-1 leading-snug">
                        1 high-impact hero banner image.
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setCreativeFormat("carousel")}
                      className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                        creativeFormat === "carousel"
                          ? "border-emerald-500 bg-emerald-50/70 text-emerald-950 font-bold shadow-2xs ring-1 ring-emerald-500/20"
                          : "border-slate-200 bg-white hover:bg-slate-50 text-slate-700"
                      }`}
                    >
                      <span className="flex items-center gap-1.5 font-bold text-slate-800">
                        <Layers className="w-4 h-4 text-emerald-600" />
                        Carousel (Multiple Images)
                      </span>
                      <span className="text-[11px] text-slate-500 font-normal block mt-1 leading-snug">
                        2 to 10 scrollable cards with per-card headlines.
                      </span>
                    </button>
                  </div>
                </div>

                {/* Primary Text Copy (Common across both) */}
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
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-800 placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-hidden resize-none"
                  />
                </div>

                {/* Call to Action Button (Common across both) */}
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                      <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
                      Call to Action ("Add Button") <span className="text-rose-500">*</span>
                    </label>
                    <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                      {conversionModality === "WEBSITE_TO_WHATSAPP" ? "Website Destination" : "Direct WhatsApp"}
                    </span>
                  </div>

                  <div className="relative">
                    <select
                      value={ctaType}
                      onChange={(e) => setCtaType(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800 outline-hidden focus:ring-2 focus:ring-emerald-500 cursor-pointer shadow-2xs transition"
                    >
                      {getSupportedCallToActions(objective, conversionModality).map((opt) => {
                        const isRecommended = opt.type === getDefaultCallToAction(objective, conversionModality);
                        return (
                          <option key={opt.type} value={opt.type}>
                            {opt.label}{isRecommended ? " (Recommended)" : ""}
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  {/* Explanatory badge & guidance for selected button */}
                  {(() => {
                    const selectedOpt = getSupportedCallToActions(objective, conversionModality).find(
                      (o) => o.type === ctaType
                    );
                    const isDirectWa = conversionModality !== "WEBSITE_TO_WHATSAPP" && ctaType !== "NO_BUTTON" && ctaType !== "LEARN_MORE";

                    return (
                      <div className="pt-1 text-xs">
                        {ctaType === "NO_BUTTON" ? (
                          <div className="w-full p-2.5 rounded-xl bg-slate-100 text-slate-600 text-[11px] leading-relaxed border border-slate-200 flex items-center gap-2">
                            <span className="font-semibold text-slate-800">Organic Ad Card:</span>
                            Ad creative will appear in feeds without an action button pill.
                          </div>
                        ) : (
                          <div className="w-full p-2.5 rounded-xl bg-white border border-slate-200 shadow-2xs flex items-center justify-between gap-3 flex-wrap">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className={`px-2.5 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 shrink-0 ${
                                isDirectWa
                                  ? "bg-emerald-600 text-white shadow-2xs"
                                  : "bg-slate-100 text-slate-800 border border-slate-200"
                              }`}>
                                {isDirectWa ? (
                                  <WhatsAppGlyph className="w-3 h-3 text-white" />
                                ) : (
                                  <ExternalLink className="w-3 h-3 text-slate-600" />
                                )}
                                {getCallToActionLabel(ctaType)}
                              </span>
                              <span className="text-[11px] text-slate-500 truncate">
                                {selectedOpt?.description || "Configured Call to Action button for your ad creative."}
                              </span>
                            </div>
                            <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200 shrink-0">
                              {isDirectWa ? "Direct WhatsApp" : "External Website"}
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>

                {/* SINGLE IMAGE FORMAT FIELDS */}
                {creativeFormat === "single" ? (
                  <div className="space-y-4 pt-1">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                          className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-800 placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-hidden"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                          Description / Subtitle
                        </label>
                        <input
                          type="text"
                          maxLength={40}
                          value={description}
                          onChange={(e) => setDescription(e.target.value)}
                          placeholder="e.g. Instant replies • 0 fees"
                          className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-800 placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-hidden"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                        Ad Banner Image <span className="text-rose-500">*</span>
                      </label>

                      {previewUrl || imageUrl ? (
                        <div className="flex items-center gap-3 p-3.5 rounded-xl border border-slate-200 bg-slate-50/80">
                          <img
                            src={previewUrl || imageUrl}
                            alt="Creative preview"
                            className="w-16 h-16 rounded-xl object-cover border border-slate-200 shadow-2xs shrink-0"
                          />
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-bold text-slate-800 truncate">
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
                            className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-xs text-slate-800 outline-hidden"
                          />
                        </div>
                      )}
                      <div className="mt-2 flex items-center gap-2 flex-wrap text-[11px]">
                        <span className="font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                          {conversionModality === "WHATSAPP_STATUS"
                            ? "📐 9:16 Vertical Story / Status (1080×1920px)"
                            : "📐 1:1 Square Feed / Stream (1080×1080px)"}
                        </span>
                        <span className="text-slate-500">
                          {conversionModality === "WHATSAPP_STATUS"
                            ? "Full-screen vertical image recommended for Status & Stories."
                            : "Square or 1.91:1 banner recommended for Newsfeed ads."}
                        </span>
                        <span className="text-slate-400 font-mono">Max: 30MB</span>
                      </div>
                    </div>
                  </div>
                ) : (
                  /* CAROUSEL FORMAT (2 to 10 CARDS) */
                  <div className="space-y-4 pt-1">
                    <div className="p-3.5 rounded-xl bg-emerald-50/60 border border-emerald-200/80 flex items-start justify-between gap-3 flex-wrap">
                      <div className="space-y-0.5">
                        <span className="text-xs font-bold text-emerald-950 flex items-center gap-1.5">
                          <Layers className="w-3.5 h-3.5 text-emerald-700" />
                          Carousel Cards Manager ({carouselCards.length} of 10)
                        </span>
                        <p className="text-[11px] text-emerald-800 leading-relaxed">
                          Meta Carousel ads showcase 2 to 10 scrollable image cards with individual headlines, descriptions, and Click-to-WhatsApp buttons.
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <input
                          ref={batchFileInputRef}
                          type="file"
                          multiple
                          accept="image/jpeg,image/png,image/webp,image/gif"
                          onChange={handleBatchImageUpload}
                          className="hidden"
                        />
                        <button
                          type="button"
                          onClick={() => batchFileInputRef.current?.click()}
                          disabled={isBatchUploading || carouselCards.length >= 10}
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs flex items-center gap-1.5 cursor-pointer shadow-2xs transition-all disabled:opacity-50"
                        >
                          {isBatchUploading ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              <span>Uploading Images...</span>
                            </>
                          ) : (
                            <>
                              <Upload className="w-3.5 h-3.5" />
                              <span>Batch Upload Images</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Cards List */}
                    <div className="space-y-3">
                      {carouselCards.map((card, idx) => (
                        <div
                          key={card.id}
                          className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 space-y-3 relative transition-all hover:border-slate-300"
                        >
                          <div className="flex items-center justify-between gap-2 border-b border-slate-200/70 pb-2">
                            <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                              <span className="w-5 h-5 rounded-full bg-emerald-600 text-white text-[10px] flex items-center justify-center font-bold">
                                {idx + 1}
                              </span>
                              Card #{idx + 1}
                            </span>

                            <div className="flex items-center gap-2">
                              {carouselCards.length > 2 && (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveCarouselCard(idx)}
                                  className="text-xs text-rose-500 hover:text-rose-700 font-semibold flex items-center gap-1 cursor-pointer"
                                  title="Remove card"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>Remove</span>
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-start">
                            {/* Card Image Thumbnail & Upload */}
                            <div className="sm:col-span-4 space-y-1.5">
                              <label className="text-[11px] font-bold text-slate-700 block">
                                Card Image <span className="text-rose-500">*</span>
                              </label>

                              {card.imageUrl ? (
                                <div className="relative group rounded-xl overflow-hidden border border-slate-200 w-full aspect-square bg-slate-100 shadow-2xs">
                                  <img
                                    src={card.imageUrl}
                                    alt={`Card #${idx + 1}`}
                                    className="w-full h-full object-cover"
                                  />
                                  <div className="absolute inset-0 bg-slate-800/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center p-2 text-center gap-1.5">
                                    <label className="px-2.5 py-1 rounded-lg bg-white/90 text-slate-800 font-bold text-[10px] cursor-pointer hover:bg-white shadow-xs">
                                      <span>Replace</span>
                                      <input
                                        type="file"
                                        accept="image/jpeg,image/png,image/webp,image/gif"
                                        onChange={(e) => handleCardSingleUpload(idx, e)}
                                        className="hidden"
                                      />
                                    </label>
                                    <button
                                      type="button"
                                      onClick={() => handleUpdateCarouselCard(idx, "imageUrl", "")}
                                      className="text-rose-300 hover:text-rose-100 text-[10px] font-semibold"
                                    >
                                      Remove
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <label className="flex flex-col items-center justify-center w-full aspect-square rounded-xl border border-dashed border-emerald-400 bg-emerald-50/50 hover:bg-emerald-100/60 transition-all cursor-pointer p-3 text-center">
                                  {uploadingCardIndex === idx ? (
                                    <Loader2 className="w-5 h-5 text-emerald-600 animate-spin" />
                                  ) : (
                                    <Upload className="w-5 h-5 text-emerald-600 mb-1" />
                                  )}
                                  <span className="text-[10px] font-bold text-emerald-900 block mt-1">
                                    {uploadingCardIndex === idx ? "Uploading..." : "Upload Image"}
                                  </span>
                                  <span className="text-[9px] text-slate-400 mt-0.5">1:1 Square</span>
                                  <input
                                    type="file"
                                    accept="image/jpeg,image/png,image/webp,image/gif"
                                    onChange={(e) => handleCardSingleUpload(idx, e)}
                                    className="hidden"
                                  />
                                </label>
                              )}

                              {!card.imageUrl && (
                                <input
                                  type="url"
                                  placeholder="Or paste image URL"
                                  value={card.imageUrl}
                                  onChange={(e) => handleUpdateCarouselCard(idx, "imageUrl", e.target.value)}
                                  className="w-full px-2 py-1 rounded-lg border border-slate-200 text-[10px] bg-white text-slate-700 outline-hidden"
                                />
                              )}
                            </div>

                            {/* Card Headline & Description */}
                            <div className="sm:col-span-8 space-y-2.5">
                              <div>
                                <div className="flex items-center justify-between mb-1">
                                  <label className="text-[11px] font-bold text-slate-700">
                                    Card Headline <span className="text-rose-500">*</span>
                                  </label>
                                  <span className={`text-[10px] font-mono ${card.headline.length > 40 ? "text-rose-500 font-bold" : "text-slate-400"}`}>
                                    {card.headline.length}/40
                                  </span>
                                </div>
                                <input
                                  type="text"
                                  maxLength={45}
                                  value={card.headline}
                                  onChange={(e) => handleUpdateCarouselCard(idx, "headline", e.target.value)}
                                  placeholder="e.g. Modern Sofa Collection"
                                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs text-slate-800 font-semibold focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-hidden"
                                />
                              </div>

                              <div>
                                <div className="flex items-center justify-between mb-1">
                                  <label className="text-[11px] font-bold text-slate-700">
                                    Card Description (Optional)
                                  </label>
                                  <span className={`text-[10px] font-mono ${card.description.length > 40 ? "text-rose-500 font-bold" : "text-slate-400"}`}>
                                    {card.description.length}/40
                                  </span>
                                </div>
                                <input
                                  type="text"
                                  maxLength={45}
                                  value={card.description}
                                  onChange={(e) => handleUpdateCarouselCard(idx, "description", e.target.value)}
                                  placeholder="e.g. 20% Off • Free Delivery"
                                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs text-slate-700 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-hidden"
                                />
                              </div>

                              <div className="pt-1 flex items-center justify-between text-[11px] text-slate-500">
                                <span className="flex items-center gap-1 font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                                  <WhatsAppGlyph className="w-2.5 h-2.5" /> Direct WhatsApp Action
                                </span>
                                {card.imageHash && (
                                  <span className="font-mono text-[9px] text-slate-400">
                                    Hash: {card.imageHash.slice(0, 10)}...
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Add Card Button */}
                    {carouselCards.length < 10 && (
                      <button
                        type="button"
                        onClick={handleAddCarouselCard}
                        className="w-full py-2.5 rounded-xl border-2 border-dashed border-emerald-400 text-emerald-800 hover:bg-emerald-50 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all"
                      >
                        <Plus className="w-4 h-4 text-emerald-700" />
                        <span>Add Carousel Card ({carouselCards.length}/10)</span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* 2. In-Thread WhatsApp Welcome Experience */}
              <div className="p-5 rounded-xl bg-white border border-slate-200 shadow-2xs space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2">
                    <div className="p-1.5 rounded-lg bg-emerald-50 text-emerald-600">
                      <MessageSquare className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                        2. In-Thread WhatsApp Welcome Flow
                      </h3>
                      <p className="text-[11px] text-slate-500">
                        The interactive starter message shown when customers open chat from your ad.
                      </p>
                    </div>
                  </div>
                </div>

                {conversionModality === "WEBSITE_TO_WHATSAPP" ? (
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-2">
                    <p className="font-semibold text-slate-800 flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5 text-emerald-700" />
                      <span>Website Destination Active</span>
                    </p>
                    <p className="text-[11px] leading-relaxed text-slate-500">
                      This campaign directs users to your website landing page (<code className="font-mono text-emerald-700">{websiteUrl || "https://..."}</code>). Visitor conversations are initiated directly on your site via your WhatsApp widget or floating button.
                    </p>
                  </div>
                ) : (
                  <>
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
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-800 placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-hidden resize-none"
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
                          className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                            welcomeType === "autofill"
                              ? "border-emerald-500 bg-emerald-50/60 ring-2 ring-emerald-500/20"
                              : "border-slate-200 hover:border-slate-300 bg-white"
                          }`}
                        >
                          <span className="font-bold text-xs text-slate-800 block">
                            Autofill Greeting
                          </span>
                          <span className="text-[11px] text-slate-500 mt-0.5 block">
                            Customer message bar is pre-filled for 1-tap sending.
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setWelcomeType("ice_breakers")}
                          className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                            welcomeType === "ice_breakers"
                              ? "border-emerald-500 bg-emerald-50/60 ring-2 ring-emerald-500/20"
                              : "border-slate-200 hover:border-slate-300 bg-white"
                          }`}
                        >
                          <span className="font-bold text-xs text-slate-800 block">
                            Interactive Icebreakers
                          </span>
                          <span className="text-[11px] text-slate-500 mt-0.5 block">
                            Up to 4 quick action pills customer can tap immediately.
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
                          className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-800 placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-hidden"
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
                              className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2"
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
                                className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs text-slate-800 outline-hidden"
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
                  </>
                )}
              </div>
            </div>

            {/* Right Column: Sticky Dual-Mode Preview */}
            <div className="lg:col-span-5 flex flex-col items-center sticky top-6 space-y-4">
              {/* Tab Switcher */}
              <div className="w-full max-w-[320px] p-1 bg-slate-100 rounded-xl border border-slate-200 flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setPreviewTab("ad_card")}
                  className={`flex-1 py-1.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    previewTab === "ad_card"
                      ? "bg-white text-slate-800 shadow-2xs border border-slate-200/60"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  Feed Ad Preview
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewTab("whatsapp_chat")}
                  className={`flex-1 py-1.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    previewTab === "whatsapp_chat"
                      ? "bg-white text-emerald-800 shadow-2xs border border-slate-200/60"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
                  WhatsApp Chat
                </button>
              </div>

              {/* View 1: Feed Ad Card Preview */}
              {previewTab === "ad_card" && (
                <div className="w-[300px] bg-white rounded-xl shadow-md border border-slate-200 overflow-hidden text-xs animate-in fade-in-50 duration-200">
                  {/* Post Header */}
                  <div className="p-3 flex items-center justify-between">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-8 h-8 rounded-full bg-emerald-600 text-white font-bold flex items-center justify-center text-xs uppercase shrink-0">
                        {businessName.slice(0, 2)}
                      </div>
                      <div className="min-w-0">
                        <span className="font-bold text-slate-800 block leading-tight truncate">
                          {businessName}
                        </span>
                        <span className="text-[10px] text-slate-400 flex items-center gap-1">
                          Sponsored • <Globe className="w-2.5 h-2.5 text-slate-400 inline" />
                        </span>
                      </div>
                    </div>
                    {creativeFormat === "carousel" && (
                      <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 flex items-center gap-1 shrink-0">
                        <Layers className="w-2.5 h-2.5" /> Carousel
                      </span>
                    )}
                  </div>

                  {/* Post Text */}
                  <p className="px-3 pb-2 text-slate-800 text-[11px] leading-relaxed line-clamp-3">
                    {primaryText || "Your compelling ad copy will display here on Facebook and Instagram feeds."}
                  </p>

                  {creativeFormat === "carousel" ? (
                    /* CAROUSEL SLIDER VIEW */
                    <>
                      {(() => {
                        const activeCard = carouselCards[activePreviewCardIndex] || carouselCards[0];
                        return (
                          <>
                            {/* Card Image with Slider Navigation Overlays */}
                            <div className="w-full h-44 bg-slate-100 flex items-center justify-center overflow-hidden relative group">
                              {activeCard?.imageUrl ? (
                                <img
                                  src={activeCard.imageUrl}
                                  alt={activeCard.headline || "Carousel card preview"}
                                  className="w-full h-full object-cover transition-transform duration-300"
                                />
                              ) : (
                                <div className="flex flex-col items-center text-slate-400 gap-1 p-4 text-center">
                                  <ImageIcon className="w-8 h-8 opacity-40" />
                                  <span className="text-[11px]">Upload image for card #{activePreviewCardIndex + 1}</span>
                                </div>
                              )}

                              {/* Navigation Arrow Overlays */}
                              {carouselCards.length > 1 && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setActivePreviewCardIndex((prev) =>
                                        prev > 0 ? prev - 1 : carouselCards.length - 1
                                      )
                                    }
                                    className="absolute left-1.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-slate-800/70 text-white flex items-center justify-center hover:bg-slate-800 transition-all cursor-pointer shadow-md"
                                    title="Previous card"
                                  >
                                    <ChevronLeft className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setActivePreviewCardIndex((prev) =>
                                        prev < carouselCards.length - 1 ? prev + 1 : 0
                                      )
                                    }
                                    className="absolute right-1.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-slate-800/70 text-white flex items-center justify-center hover:bg-slate-800 transition-all cursor-pointer shadow-md"
                                    title="Next card"
                                  >
                                    <ChevronRight className="w-3.5 h-3.5" />
                                  </button>
                                </>
                              )}

                              {/* Card Counter Badge */}
                              <div className="absolute bottom-2 right-2 px-2 py-0.5 rounded-full bg-slate-800/80 text-white text-[9px] font-bold backdrop-blur-xs">
                                {activePreviewCardIndex + 1} / {carouselCards.length}
                              </div>
                            </div>

                            {/* Card Headline & CTA Bar */}
                            <div className="p-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2">
                              <div className="min-w-0 flex-1">
                                <span className="text-[9px] uppercase tracking-wider font-semibold text-slate-400 block truncate">
                                  {conversionModality === "WEBSITE_TO_WHATSAPP"
                                    ? websiteUrl
                                      ? new URL(websiteUrl.startsWith("http") ? websiteUrl : `https://${websiteUrl}`).hostname
                                      : "WEBSITE"
                                    : "WA.ME"}
                                </span>
                                <span className="font-bold text-[11px] text-slate-800 truncate block">
                                  {activeCard?.headline || "Chat on WhatsApp"}
                                </span>
                                {activeCard?.description && (
                                  <span className="text-[10px] text-slate-500 truncate block">
                                    {activeCard.description}
                                  </span>
                                )}
                              </div>

                              {ctaType !== "NO_BUTTON" && (
                                <div
                                  className={`px-2.5 py-1.5 rounded-lg font-bold text-[10px] flex items-center gap-1.5 shadow-2xs shrink-0 transition-all ${
                                    conversionModality !== "WEBSITE_TO_WHATSAPP" && ctaType !== "LEARN_MORE"
                                      ? "bg-emerald-600 text-white"
                                      : "bg-slate-100 text-slate-800 border border-slate-300"
                                  }`}
                                >
                                  {conversionModality !== "WEBSITE_TO_WHATSAPP" && ctaType !== "LEARN_MORE" ? (
                                    <WhatsAppGlyph className="w-3 h-3 fill-current" />
                                  ) : (
                                    <ExternalLink className="w-3 h-3 text-slate-600" />
                                  )}
                                  <span className="whitespace-nowrap">{getCallToActionLabel(ctaType)}</span>
                                </div>
                              )}
                            </div>

                            {/* Dot Indicators */}
                            <div className="py-2 bg-slate-100/60 border-t border-slate-100 flex items-center justify-center gap-1">
                              {carouselCards.map((_, idx) => (
                                <button
                                  key={idx}
                                  type="button"
                                  onClick={() => setActivePreviewCardIndex(idx)}
                                  className={`w-1.5 h-1.5 rounded-full transition-all cursor-pointer ${
                                    activePreviewCardIndex === idx
                                      ? "bg-emerald-600 w-3"
                                      : "bg-slate-300 hover:bg-slate-400"
                                  }`}
                                  title={`Go to card ${idx + 1}`}
                                />
                              ))}
                            </div>
                          </>
                        );
                      })()}
                    </>
                  ) : (
                    /* SINGLE IMAGE VIEW */
                    <>
                      {/* Banner Image */}
                      <div className="w-full h-44 bg-slate-100 flex items-center justify-center overflow-hidden relative">
                        {previewUrl || imageUrl ? (
                          <img
                            src={previewUrl || imageUrl}
                            alt="Ad creative preview"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="flex flex-col items-center text-slate-400 gap-1">
                            <ImageIcon className="w-8 h-8 opacity-40" />
                            <span className="text-[11px]">Upload creative banner</span>
                          </div>
                        )}
                      </div>

                      {/* Bottom CTA Bar */}
                      <div className="p-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <span className="text-[9px] uppercase tracking-wider font-semibold text-slate-400 block truncate">
                            {conversionModality === "WEBSITE_TO_WHATSAPP"
                              ? websiteUrl
                                ? new URL(websiteUrl.startsWith("http") ? websiteUrl : `https://${websiteUrl}`).hostname
                                : "WEBSITE"
                              : "WA.ME"}
                          </span>
                          <span className="font-bold text-[11px] text-slate-800 truncate block">
                            {headline || "Chat on WhatsApp"}
                          </span>
                        </div>

                        {ctaType !== "NO_BUTTON" && (
                          <div
                            className={`px-2.5 py-1.5 rounded-lg font-bold text-[10px] flex items-center gap-1.5 shadow-2xs shrink-0 transition-all ${
                              conversionModality !== "WEBSITE_TO_WHATSAPP" && ctaType !== "LEARN_MORE"
                                ? "bg-emerald-600 text-white"
                                : "bg-slate-100 text-slate-800 border border-slate-300"
                            }`}
                          >
                            {conversionModality !== "WEBSITE_TO_WHATSAPP" && ctaType !== "LEARN_MORE" ? (
                              <WhatsAppGlyph className="w-3 h-3 fill-current" />
                            ) : (
                              <ExternalLink className="w-3 h-3 text-slate-600" />
                            )}
                            <span className="whitespace-nowrap">{getCallToActionLabel(ctaType)}</span>
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* View 2: WhatsApp Chat Preview */}
              {previewTab === "whatsapp_chat" && (
                <div className="w-full flex justify-center animate-in fade-in-50 duration-200">
                  <WhatsAppPhoneMockup
                    businessName={businessName}
                    businessPhone={businessPhone}
                    greetingText={greetingText}
                    mode={welcomeType}
                    autofillContent={autofillContent}
                    icebreakers={icebreakers}
                    ctaType={ctaType}
                  />
                </div>
              )}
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

        {currentStep < 3 ? (
          <button
            type="button"
            onClick={handleNext}
            className="flex items-center gap-1.5 text-xs font-bold px-5 py-2.5 rounded-xl bg-[#008069] hover:bg-[#006a57] text-white shadow-xs cursor-pointer transition-all active:scale-[0.98]"
          >
            Continue <ChevronRight className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            disabled={submitting}
            onClick={handleSubmit}
            className="flex items-center gap-2 text-xs font-bold px-6 py-2.5 rounded-xl bg-[#008069] hover:bg-[#006a57] text-white shadow-xs cursor-pointer transition-all active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed"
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

      {/* 5-Stage Publishing Pipeline, Success & Rollback Modal */}
      {(submitting || submissionStatus === "submitting" || submissionStatus === "success" || submissionStatus === "error") && (
        <div className="fixed inset-0 bg-emerald-950/40 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in-50">
          <div className="bg-white rounded-xl p-6 sm:p-8 max-w-lg w-full shadow-xl border border-slate-200 text-center space-y-6 animate-in zoom-in-95 max-h-[90vh] overflow-y-auto">
            {submissionStatus === "success" ? (
              /* Celebratory Success View */
              <div className="space-y-5 animate-in zoom-in-95 duration-300">
                <div className="w-16 h-16 rounded-xl bg-emerald-50 border-2 border-emerald-500 text-emerald-600 flex items-center justify-center mx-auto shadow-lg shadow-emerald-500/10">
                  <CheckCircle2 className="w-9 h-9 text-emerald-600" />
                </div>

                <div>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 uppercase tracking-wider mb-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    Published to Meta Ads Manager
                  </span>
                  <h3 className="text-xl font-extrabold text-slate-800">
                    Campaign Published Successfully!
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                    Your Click-to-WhatsApp campaign has successfully passed Meta Marketing API validation and is now ready in your ad account.
                  </p>
                </div>

                {/* Published Campaign Metadata Summary */}
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-left space-y-2.5 text-xs">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                    <span className="text-slate-500 font-medium">Campaign</span>
                    <span className="font-bold text-slate-800 truncate max-w-[220px]">{campaignName}</span>
                  </div>
                  {createdAdResult?.metaCampaignId && (
                    <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                      <span className="text-slate-500 font-medium">Campaign ID</span>
                      <span className="font-mono font-bold text-slate-800 bg-white px-2 py-0.5 rounded border border-slate-200 text-[11px]">
                        {createdAdResult.metaCampaignId}
                      </span>
                    </div>
                  )}
                  {createdAdResult?.metaAdId && (
                    <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                      <span className="text-slate-500 font-medium">Ad ID</span>
                      <span className="font-mono font-bold text-slate-800 bg-white px-2 py-0.5 rounded border border-slate-200 text-[11px]">
                        {createdAdResult.metaAdId}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                    <span className="text-slate-500 font-medium">Call to Action</span>
                    <span className="inline-flex items-center gap-1.5 font-bold text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-full text-[11px] border border-emerald-200">
                      <WhatsAppGlyph className="w-3.5 h-3.5 text-emerald-600" />
                      {getCallToActionLabel(ctaType)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 font-medium">Daily Budget</span>
                    <span className="font-bold text-slate-800">{currency} {dailyBudgetDollars.toFixed(2)}/day</span>
                  </div>
                </div>

                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => onSuccess(createdAdResult)}
                    className="w-full py-3 px-4 rounded-xl bg-[#008069] hover:bg-[#006a57] text-white font-bold text-xs shadow-xs transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99]"
                  >
                    <Rocket className="w-4 h-4" />
                    View Live in Dashboard
                  </button>
                </div>
              </div>
            ) : submissionStatus === "error" ? (
              /* Error & Rollback View */
              <div className="space-y-5 animate-in zoom-in-95 duration-300">
                <div className="w-16 h-16 rounded-xl bg-rose-50 border-2 border-rose-300 text-rose-600 flex items-center justify-center mx-auto shadow-lg shadow-rose-500/10">
                  <AlertCircle className="w-9 h-9 text-rose-600" />
                </div>

                <div>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-rose-100 text-rose-800 uppercase tracking-wider mb-2">
                    Publishing Halted
                  </span>
                  <h3 className="text-xl font-extrabold text-slate-800">
                    Meta API Configuration Rejection
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                    Meta returned an error during the publishing pipeline. Review the remediation instructions below.
                  </p>
                </div>

                {/* Error Banner with Actionable Translation */}
                <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 text-left space-y-3">
                  <div className="flex items-start gap-2.5 text-xs text-rose-900 font-medium leading-relaxed">
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <span>{submissionError || errorMessage || "An unexpected error occurred while communicating with Meta."}</span>
                  </div>

                  {/* Automatic Rollback Safeguard Explanation */}
                  <div className="bg-white rounded-xl p-3 border border-rose-200/80 text-[11px] text-slate-700 space-y-1">
                    <div className="flex items-center gap-1.5 font-bold text-slate-800">
                      <span>🛡️ Automated Rollback Safeguard Executed</span>
                    </div>
                    <p className="text-slate-600 leading-normal">
                      To prevent orphan campaigns and unexpected billing on your Meta Ad Account, any partially registered campaign draft created during this attempt was automatically purged from Meta Ads Manager.
                    </p>
                  </div>
                </div>

                {/* Remediation Action Buttons */}
                <div className="pt-2 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setSubmissionStatus("idle");
                      setSubmissionStage(0);
                      setSubmitting(false);
                      setSubmissionError(null);
                    }}
                    className="flex-1 py-2.5 px-4 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 font-semibold text-xs transition-all cursor-pointer"
                  >
                    Close & Edit Settings
                  </button>
                  <button
                    type="button"
                    onClick={handleSubmit}
                    className="flex-1 py-2.5 px-4 rounded-xl bg-[#008069] hover:bg-[#006a57] text-white font-bold text-xs shadow-xs transition-all cursor-pointer"
                  >
                    Retry Publishing
                  </button>
                </div>
              </div>
            ) : (
              /* Staged 5-Stage Publishing Progress View */
              <div className="space-y-6">
                <div className="w-14 h-14 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto shadow-xs">
                  <Loader2 className="w-7 h-7 text-emerald-600 animate-spin" />
                </div>

                <div>
                  <h3 className="text-lg font-bold text-slate-800">
                    Publishing to Meta Ads Network
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Orchestrating campaign, ad set, targeting, and creative assets across Meta Marketing Network.
                  </p>
                </div>

                {/* Animated Percentage Progress Bar */}
                <div className="space-y-1.5 bg-slate-50 p-3 rounded-xl border border-slate-100">
                  <div className="w-full bg-slate-200/80 rounded-full h-2 overflow-hidden">
                    <div
                      className="bg-emerald-600 h-2 rounded-full transition-all duration-500 ease-out"
                      style={{ width: `${Math.min(100, Math.max(20, submissionStage * 20))}%` }}
                    />
                  </div>
                  <div className="flex justify-between items-center text-[10px] font-bold text-slate-500">
                    <span className="text-emerald-700">
                      {Math.min(100, Math.max(20, submissionStage * 20))}% Completed
                    </span>
                    <span>Stage {Math.min(5, Math.max(1, submissionStage))} of 5</span>
                  </div>
                </div>

                {/* 5 Sequential Dependency Stages Checklist */}
                <div className="space-y-2.5 text-left bg-slate-50 p-4 rounded-xl border border-slate-100">
                  {[
                    {
                      stage: 1,
                      title: "Media Asset Processing",
                      desc: creativeFormat === "carousel"
                        ? `Validating & processing ${carouselCards.length} carousel image cards`
                        : uploadedImageHash
                        ? `Media verified (Hash: ${uploadedImageHash.slice(0, 10)}...)`
                        : imageUrl
                        ? "Uploading image to Meta Media Library"
                        : "Standard creative asset validated",
                    },
                    {
                      stage: 2,
                      title: "Welcome Experience Structuring",
                      desc:
                        conversionModality === "WEBSITE_TO_WHATSAPP"
                          ? "Website destination (Welcome flow bypassed)"
                          : welcomeType === "ice_breakers"
                          ? `Formatting ${icebreakers.length} Icebreaker prompts`
                          : "Formatting Autofill pre-filled starter message",
                    },
                    {
                      stage: 3,
                      title: "ODAX Campaign Instantiation",
                      desc: `${getObjectiveLabel(objective)} • ${currency} ${dailyBudgetDollars}/day`,
                    },
                    {
                      stage: 4,
                      title: "Ad Set & Destination Binding",
                      desc: `${
                        conversionModality === "WHATSAPP_STATUS"
                          ? "Status & Stories Placements"
                          : conversionModality === "WEBSITE_TO_WHATSAPP"
                          ? "Website to WhatsApp"
                          : "Direct WhatsApp Destination"
                      } • Age ${ageMin}-${audienceMode === "advantage" ? "65+" : ageMax}`,
                    },
                    {
                      stage: 5,
                      title: "Creative Assembly & Final Ad Launch",
                      desc: `Attaching "${getCallToActionLabel(ctaType)}" CTA button & activating ad`,
                    },
                  ].map((item) => {
                    const isPassed = submissionStage > item.stage;
                    const isCurrent = submissionStage === item.stage;
                    return (
                      <div key={item.stage} className="flex items-start gap-3">
                        <div className="mt-0.5 shrink-0">
                          {isPassed ? (
                            <div className="w-4 h-4 rounded-full bg-emerald-600 text-white flex items-center justify-center text-[10px] font-bold">
                              ✓
                            </div>
                          ) : isCurrent ? (
                            <Loader2 className="w-4 h-4 text-emerald-600 animate-spin" />
                          ) : (
                            <div className="w-4 h-4 rounded-full border border-slate-300 bg-white" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p
                            className={`text-xs ${
                              isPassed
                                ? "text-slate-800 font-semibold"
                                : isCurrent
                                ? "text-emerald-700 font-bold"
                                : "text-slate-400 font-medium"
                            }`}
                          >
                            {item.title}
                          </p>
                          <p
                            className={`text-[10px] truncate ${
                              isCurrent ? "text-emerald-600 font-medium" : "text-slate-400"
                            }`}
                          >
                            {item.desc}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
