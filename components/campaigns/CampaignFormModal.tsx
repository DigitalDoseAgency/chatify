"use client";

import React, { useState, useEffect, useTransition, useMemo, useRef } from "react";
import { type Campaign, type Contact, type Media } from "@/lib/db/schema";
import { type FlowSummary } from "@/lib/types/flows";
import { formatMessagingTier } from "@/lib/meta/constants";
import {
  createCampaignAction,
  updateCampaignAction,
  type CampaignInput,
} from "@/app/(dashboard)/campaigns/actions";
import { uploadMediaAction, getMediasAction } from "@/app/(dashboard)/medias/actions";
import { getFlowsAction } from "@/app/(dashboard)/flows/actions";
import {
  RocketIcon,
  CalendarIcon,
  UsersIcon,
  PhotoIcon,
  VideoCameraIcon,
  DocumentTextIcon,
  ChatBubbleIcon,
  EyeSlashIcon,
  BoltIcon,
  TagIcon,
  ShieldCheckIcon,
  CheckCircleIcon,
  PlayIcon,
  ArrowUpTrayIcon,
  Squares2X2Icon,
  BotIcon,
  LockClosedIcon,
  AdjustmentsHorizontalIcon,
} from "./CampaignIcons";

export interface CampaignFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  campaign?: Campaign | null;
  contacts?: Contact[];
  businessTierLimit?: string;
  onSuccess?: (campaign: Campaign) => void;
}

export interface UnifiedTemplate {
  id: string;
  name: string;
  isMeta: boolean;
  category: string;
  headerType: "text" | "image" | "video" | "document" | "none";
  header: string;
  body: string;
  footer: string;
  buttons: string[];
  variables: string[];
}

const PRESET_TEMPLATES: UnifiedTemplate[] = [
  {
    id: "promo_special",
    name: "Special Promotional Offer",
    isMeta: false,
    category: "MARKETING",
    headerType: "image",
    header: "🎉 Exclusive Special Offer!",
    body: "Hi {{1}}, we have an exclusive limited-time offer for our {{2}} members! Enjoy 25% off across our entire catalog this week. Use code {{3}} at checkout.",
    footer: "Reply STOP to unsubscribe",
    buttons: ["Shop Now", "Talk to an Agent"],
    variables: ["1", "2", "3"],
  },
  {
    id: "product_launch",
    name: "New Product Announcement",
    isMeta: false,
    category: "MARKETING",
    headerType: "image",
    header: "🚀 Introducing Our New Collection",
    body: "Hello {{1}}, be the first to explore our latest arrivals engineered to help you achieve more in {{2}}. Check out the new collection today!",
    footer: "Reply STOP to opt out",
    buttons: ["Explore Products", "Contact Sales"],
    variables: ["1", "2"],
  },
  {
    id: "event_invite",
    name: "VIP Event & Webinar Invite",
    isMeta: false,
    category: "MARKETING",
    headerType: "video",
    header: "🎟️ You are Invited: Live VIP Session",
    body: "Hi {{1}}, join our exclusive interactive session on digital growth and automation on {{2}}. Reserve your spot now before seats fill up.",
    footer: "Reply STOP to unsubscribe",
    buttons: ["Register Now", "Learn More"],
    variables: ["1", "2"],
  },
  {
    id: "order_confirmation",
    name: "Order & Booking Confirmation",
    isMeta: false,
    category: "UTILITY",
    headerType: "text",
    header: "Order Confirmed",
    body: "Hi {{1}},\n\nThank you for your purchase! Your order number is {{2}}.\n\nEstimated delivery: {{3}}.\n\nWe will notify you once dispatched.",
    footer: "DigitalDose Verified Portal",
    buttons: ["Track Order", "Customer Support"],
    variables: ["1", "2", "3"],
  },
  {
    id: "custom_broadcast",
    name: "Custom Broadcast Message",
    isMeta: false,
    category: "CUSTOM",
    headerType: "text",
    header: "📢 Important Announcement",
    body: "Hi {{1}}, we are pleased to share an important update with you regarding {{2}}. Please let us know if you have questions.",
    footer: "Reply STOP to opt out",
    buttons: ["View Details"],
    variables: ["1", "2"],
  },
];

function extractVariablesFromText(text: string): string[] {
  const matches = text.match(/{{([^{}]+)}}/g);
  if (!matches) return [];
  const vars: string[] = [];
  for (const match of matches) {
    const raw = match.replace(/[{}]/g, "").trim();
    if (!vars.includes(raw)) {
      vars.push(raw);
    }
  }
  return vars;
}

function getMetaDailyLimit(tier?: string | null): number {
  return formatMessagingTier(tier).limit;
}

export default function CampaignFormModal({
  isOpen,
  onClose,
  campaign,
  contacts = [],
  businessTierLimit = "TIER_250",
  onSuccess,
}: CampaignFormModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isPending, startTransition] = useTransition();
  const isEditing = Boolean(campaign);
  const [activeStep, setActiveStep] = useState<1 | 2 | 3 | 4>(1);

  // Form State - Step 1
  const [name, setName] = useState("");

  const metaDailyLimit = useMemo(() => {
    return getMetaDailyLimit(businessTierLimit);
  }, [businessTierLimit]);

  const [optOutKeywords, setOptOutKeywords] = useState<string[]>([
    "STOP",
    "UNSUBSCRIBE",
  ]);
  const [newKeyword, setNewKeyword] = useState("");

  // Audience Targeting State
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [newCategoryInput, setNewCategoryInput] = useState("");
  const [gender, setGender] = useState<"all" | "male" | "female" | "other">("all");

  // Age slider state
  const [ageMin, setAgeMin] = useState<number>(18);
  const [ageMax, setAgeMax] = useState<number>(65);

  // Step 2 Media & Template State
  const [userMedias, setUserMedias] = useState<Media[]>([]);
  const [isUploadingMedia, setIsUploadingMedia] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [selectedTemplateId, setSelectedTemplateId] = useState<string>("promo_special");
  const [headerType, setHeaderType] = useState<"text" | "image" | "video" | "document" | "none">("image");
  const [headerMediaUrl, setHeaderMediaUrl] = useState<string>("");
  const [headerMediaId, setHeaderMediaId] = useState<string>("");
  const [headerFilename, setHeaderFilename] = useState<string>("");

  const [templateHeader, setTemplateHeader] = useState("🎉 Exclusive Special Offer!");
  const [templateBody, setTemplateBody] = useState(
    "Hi {{1}}, we have an exclusive limited-time offer for our {{2}} members! Enjoy 25% off across our entire catalog this week. Use code {{3}} at checkout."
  );
  const [templateFooter, setTemplateFooter] = useState("Reply STOP to unsubscribe");
  const [templateButtons, setTemplateButtons] = useState<string[]>([
    "Shop Now",
    "Talk to an Agent",
  ]);

  // Step 3: Flows
  const [userFlows, setUserFlows] = useState<FlowSummary[]>([]);
  const [selectedFlowId, setSelectedFlowId] = useState<string | null>(null);
  const [flowSearch, setFlowSearch] = useState("");

  // Dynamic Variable Mappings
  const [variableMappings, setVariableMappings] = useState<
    Record<string, { source: string; sampleValue: string }>
  >({
    "1": { source: "name", sampleValue: "Alex Johnson" },
    "2": { source: "category", sampleValue: "VIP Customer" },
    "3": { source: "custom", sampleValue: "SAVE25" },
  });

  const [error, setError] = useState<string | null>(null);

  // Fetch medias & flows on open
  useEffect(() => {
    if (isOpen) {
      getMediasAction().then((res) => {
        if (res.success && res.data) {
          setUserMedias(res.data);
          if (res.data.length > 0 && !headerMediaUrl) {
            setHeaderMediaUrl(`/api/medias/${res.data[0].filename}`);
            setHeaderMediaId(res.data[0].id);
            setHeaderFilename(res.data[0].filename);
          }
        }
      });

      getFlowsAction({ limit: 100 }).then((res) => {
        if (res.success && res.data) {
          setUserFlows(res.data.flows);
        }
      });
    }
  }, [isOpen, headerMediaUrl]);

  // Demographic counts
  const genderCounts = useMemo(() => {
    return {
      all: contacts.length,
      male: contacts.filter((c) => c.gender === "male").length,
      female: contacts.filter((c) => c.gender === "female").length,
      other: contacts.filter((c) => c.gender === "other").length,
    };
  }, [contacts]);

  const categoryCounts = useMemo(() => {
    const map: Record<string, number> = {};
    contacts.forEach((c) => {
      const cat = c.category?.trim();
      if (cat) map[cat] = (map[cat] || 0) + 1;
    });
    return map;
  }, [contacts]);

  const availableCategories = useMemo(() => {
    const cats = new Set<string>();
    contacts.forEach((c) => {
      if (c.category && c.category.trim()) cats.add(c.category.trim());
    });
    return Array.from(cats);
  }, [contacts]);

  const matchedContactsCount = useMemo(() => {
    return contacts.filter((c) => {
      if (!c.phoneNumber || !c.phoneNumber.trim()) return false;
      if (
        selectedCategories.length > 0 &&
        (!c.category || !selectedCategories.includes(c.category.trim()))
      ) {
        return false;
      }
      if (gender !== "all" && c.gender && c.gender !== gender) {
        return false;
      }
      if (ageMin > 18 || ageMax < 65) {
        if (c.age !== null && c.age !== undefined) {
          if (c.age < ageMin) return false;
          if (ageMax < 65 && c.age > ageMax) return false;
        }
      }
      return true;
    }).length;
  }, [contacts, selectedCategories, gender, ageMin, ageMax]);

  const matchPercentage = useMemo(() => {
    if (contacts.length === 0) return 0;
    return Math.round((matchedContactsCount / contacts.length) * 100);
  }, [matchedContactsCount, contacts.length]);

  const detectedVariables = useMemo(() => {
    const combined = `${templateHeader} ${templateBody}`;
    return extractVariablesFromText(combined);
  }, [templateHeader, templateBody]);

  const renderedBody = useMemo(() => {
    let text = templateBody;
    for (const [key, mapping] of Object.entries(variableMappings)) {
      const val = mapping.sampleValue || `{{${key}}}`;
      const regex = new RegExp(`\\{\\{\\s*${key}\\s*\\}\\}`, "gi");
      text = text.replace(regex, val);
    }
    return text;
  }, [templateBody, variableMappings]);

  const renderedHeader = useMemo(() => {
    let text = templateHeader;
    for (const [key, mapping] of Object.entries(variableMappings)) {
      const val = mapping.sampleValue || `{{${key}}}`;
      const regex = new RegExp(`\\{\\{\\s*${key}\\s*\\}\\}`, "gi");
      text = text.replace(regex, val);
    }
    return text;
  }, [templateHeader, variableMappings]);

  const currentTemplate = useMemo(() => {
    return PRESET_TEMPLATES.find((t) => t.id === selectedTemplateId) || PRESET_TEMPLATES[0];
  }, [selectedTemplateId]);

  const selectedFlow = useMemo(() => {
    if (!selectedFlowId) return null;
    return userFlows.find((f) => f.id === selectedFlowId) || null;
  }, [userFlows, selectedFlowId]);

  // Sync state on open/edit
  useEffect(() => {
    if (campaign) {
      setName(campaign.name || "");
      setOptOutKeywords(campaign.optOutKeywords || ["STOP", "UNSUBSCRIBE"]);
      setSelectedCategories(
        Array.isArray(campaign.category)
          ? (campaign.category as string[])
          : []
      );
      setGender(campaign.gender || "all");

      if (campaign.ageRange && campaign.ageRange !== "all") {
        if (campaign.ageRange === "18-25") {
          setAgeMin(18);
          setAgeMax(25);
        } else if (campaign.ageRange === "26-35") {
          setAgeMin(26);
          setAgeMax(35);
        } else if (campaign.ageRange === "36-50") {
          setAgeMin(36);
          setAgeMax(50);
        } else if (campaign.ageRange === "50+") {
          setAgeMin(50);
          setAgeMax(65);
        } else {
          const parts = campaign.ageRange.split("-");
          setAgeMin(Number(parts[0]) || 18);
          setAgeMax(Number(parts[1]) || 65);
        }
      } else {
        setAgeMin(18);
        setAgeMax(65);
      }

      const tData = (campaign.whatsappTemplateData as Record<string, unknown>) || {};
      if (tData.presetId) setSelectedTemplateId(String(tData.presetId));
      if (tData.headerType) setHeaderType(tData.headerType as "text" | "image" | "video" | "document" | "none");
      if (tData.headerMediaUrl) setHeaderMediaUrl(String(tData.headerMediaUrl));
      if (tData.headerMediaId) setHeaderMediaId(String(tData.headerMediaId));
      if (tData.headerFilename) setHeaderFilename(String(tData.headerFilename));
      if (tData.header) setTemplateHeader(String(tData.header));
      if (tData.body) setTemplateBody(String(tData.body));
      if (tData.footer) setTemplateFooter(String(tData.footer));
      if (Array.isArray(tData.buttons)) setTemplateButtons(tData.buttons as string[]);
      if (tData.flowId) setSelectedFlowId(String(tData.flowId));
    } else {
      setName("");
      setOptOutKeywords(["STOP", "UNSUBSCRIBE"]);
      setSelectedCategories([]);
      setGender("all");
      setAgeMin(18);
      setAgeMax(65);
      setSelectedTemplateId("promo_special");
      const defaultPreset = PRESET_TEMPLATES[0];
      setHeaderType(defaultPreset.headerType);
      setTemplateHeader(defaultPreset.header);
      setTemplateBody(defaultPreset.body);
      setTemplateFooter(defaultPreset.footer);
      setTemplateButtons(defaultPreset.buttons);
      setSelectedFlowId(null);
    }
    setActiveStep(1);
    setError(null);
  }, [campaign, isOpen]);

  if (!isOpen) return null;

  const handleSelectTemplate = (template: UnifiedTemplate) => {
    setSelectedTemplateId(template.id);
    setHeaderType(template.headerType);
    setTemplateHeader(template.header);
    setTemplateBody(template.body);
    setTemplateFooter(template.footer);
    setTemplateButtons([...template.buttons]);

    const detected = Array.from(
      new Set([
        ...extractVariablesFromText(template.header),
        ...extractVariablesFromText(template.body),
      ])
    );

    const newMap: Record<string, { source: string; sampleValue: string }> = {
      ...variableMappings,
    };

    detected.forEach((v, idx) => {
      if (!newMap[v]) {
        if (v === "1" || v.toLowerCase().includes("name")) {
          newMap[v] = { source: "name", sampleValue: contacts[0]?.name || "Alex Johnson" };
        } else if (v === "2" || v.toLowerCase().includes("category")) {
          newMap[v] = { source: "category", sampleValue: contacts[0]?.category || "VIP Member" };
        } else {
          newMap[v] = { source: "custom", sampleValue: idx === 2 ? "SAVE25" : `Sample ${v}` };
        }
      }
    });

    setVariableMappings(newMap);
  };

  const handleVariableSourceChange = (varKey: string, newSource: string) => {
    let sample = "";
    if (newSource === "name") sample = contacts[0]?.name || "Alex Johnson";
    else if (newSource === "phone") sample = contacts[0]?.phoneNumber || "+1 555-0199";
    else if (newSource === "category") sample = contacts[0]?.category || "VIP Member";
    else if (newSource === "company") sample = "DigitalDose";
    else sample = variableMappings[varKey]?.sampleValue || "Custom Value";

    setVariableMappings({
      ...variableMappings,
      [varKey]: { source: newSource, sampleValue: sample },
    });
  };

  const handleVariableSampleChange = (varKey: string, newSample: string) => {
    setVariableMappings({
      ...variableMappings,
      [varKey]: {
        source: variableMappings[varKey]?.source || "custom",
        sampleValue: newSample,
      },
    });
  };

  const handleSelectMediaAsset = (m: Media) => {
    setHeaderMediaId(m.id);
    setHeaderFilename(m.filename);
    setHeaderMediaUrl(`/api/medias/${m.filename}`);
  };

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsUploadingMedia(true);
    setUploadError(null);

    const formData = new FormData();
    formData.append("files", files[0]);

    try {
      const res = await uploadMediaAction(formData);
      if (res.success && res.data && res.data.length > 0) {
        const uploaded = res.data[0];
        setUserMedias([uploaded, ...userMedias]);
        handleSelectMediaAsset(uploaded);
      } else {
        setUploadError(res.error || "Failed to upload media file.");
      }
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Error uploading file.");
    } finally {
      setIsUploadingMedia(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleToggleCategory = (cat: string) => {
    if (selectedCategories.includes(cat)) {
      setSelectedCategories(selectedCategories.filter((c) => c !== cat));
    } else {
      setSelectedCategories([...selectedCategories, cat]);
    }
  };

  const handleSelectAllCategories = () => {
    if (selectedCategories.length === availableCategories.length) {
      setSelectedCategories([]);
    } else {
      setSelectedCategories([...availableCategories]);
    }
  };

  const handleAddCustomCategory = () => {
    const clean = newCategoryInput.trim();
    if (clean && !selectedCategories.includes(clean)) {
      setSelectedCategories([...selectedCategories, clean]);
      setNewCategoryInput("");
    }
  };

  const handleAddKeyword = (e: React.KeyboardEvent | React.MouseEvent) => {
    if ("key" in e && e.key !== "Enter") return;
    e.preventDefault();
    const clean = newKeyword.trim().toUpperCase();
    if (clean && !optOutKeywords.includes(clean)) {
      setOptOutKeywords([...optOutKeywords, clean]);
      setNewKeyword("");
    }
  };

  const handleRemoveKeyword = (kw: string) => {
    setOptOutKeywords(optOutKeywords.filter((k) => k !== kw));
  };

  // Submit supporting Launch Now vs Schedule Later
  const handleFinalSubmit = (mode: "launch_now" | "schedule_later") => {
    setError(null);

    if (!name.trim()) {
      setError("Campaign name is required.");
      setActiveStep(1);
      return;
    }

    let finalScheduledAt: string | null = null;
    let finalStatus: "active" | "pending" = "pending";

    if (mode === "schedule_later") {
      finalStatus = "pending";
      const target = new Date();
      target.setDate(target.getDate() + 1);
      target.setHours(9, 0, 0, 0);
      finalScheduledAt = target.toISOString();
    } else {
      finalStatus = "active";
      finalScheduledAt = null;
    }

    const templateVarsMap: Record<string, string> = {};
    Object.entries(variableMappings).forEach(([k, val]) => {
      if (val.source === "name") templateVarsMap[k] = "{{contact.name}}";
      else if (val.source === "category") templateVarsMap[k] = "{{contact.category}}";
      else if (val.source === "company") templateVarsMap[k] = "{{contact.company}}";
      else if (val.source === "phone") templateVarsMap[k] = "{{contact.phoneNumber}}";
      else templateVarsMap[k] = val.sampleValue || `{{${k}}}`;
    });

    const payload: CampaignInput = {
      name: name.trim(),
      dailyLimit: metaDailyLimit,
      scheduledAt: finalScheduledAt,
      optOutKeywords,
      category: selectedCategories.length > 0 ? selectedCategories : null,
      gender,
      ageRange: ageMin === 18 && ageMax >= 65 ? null : `${ageMin}-${ageMax >= 65 ? "65+" : ageMax}`,
      status: finalStatus,
      whatsappTemplateData: {
        presetId: currentTemplate?.id,
        headerType,
        header: templateHeader,
        headerMediaUrl: headerType !== "text" && headerType !== "none" ? headerMediaUrl : undefined,
        headerMediaId: headerType !== "text" && headerType !== "none" ? headerMediaId : undefined,
        headerFilename: headerType !== "text" && headerType !== "none" ? headerFilename : undefined,
        body: templateBody,
        footer: templateFooter,
        buttons: templateButtons,
        flowId: selectedFlow?.id || null,
        flowName: selectedFlow?.name || null,
      },
      whatsappTemplateVariables: templateVarsMap,
    };

    startTransition(async () => {
      if (isEditing && campaign) {
        const res = await updateCampaignAction(campaign.id, payload);
        if (!res.success) {
          setError(res.error || "Failed to update campaign.");
        } else if (res.data) {
          if (onSuccess) onSuccess(res.data);
          onClose();
        }
      } else {
        const res = await createCampaignAction(payload);
        if (!res.success) {
          setError(res.error || "Failed to create campaign.");
        } else if (res.data) {
          if (onSuccess) onSuccess(res.data);
          onClose();
        }
      }
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="relative w-full max-w-5xl bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow-md shadow-emerald-600/20">
              <BoltIcon className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900">
                {isEditing ? "Edit Broadcast Campaign" : "Create Broadcast Campaign"}
              </h2>
              <p className="text-xs text-slate-500">
                4-step wizard: Campaign details, message template, automation flows, and confirmation.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* 4-Step Navigation Tabs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 border-b border-slate-100 bg-white text-xs font-semibold px-4 sm:px-6">
          {[
            { step: 1, label: "1. Campaign & Audience", icon: UsersIcon },
            { step: 2, label: "2. Template & Medias", icon: DocumentTextIcon },
            { step: 3, label: "3. Automation Flows", icon: BoltIcon },
            { step: 4, label: "4. Confirmation", icon: CheckCircleIcon },
          ].map((s) => {
            const isActive = activeStep === s.step;
            const IconC = s.icon;
            return (
              <button
                key={s.step}
                type="button"
                onClick={() => setActiveStep(s.step as 1 | 2 | 3 | 4)}
                className={`py-3 flex items-center justify-center gap-2 border-b-2 transition-all cursor-pointer ${
                  isActive
                    ? "border-emerald-600 text-emerald-700 font-bold"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                <span
                  className={`h-4.5 w-4.5 rounded-full flex items-center justify-center text-[10px] ${
                    isActive ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {s.step}
                </span>
                <IconC className={`w-3.5 h-3.5 ${isActive ? "text-emerald-600" : "text-slate-400"}`} />
                <span className="truncate">{s.label}</span>
              </button>
            );
          })}
        </div>

        {/* Error Alert */}
        {error && (
          <div className="mx-6 mt-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
            {error}
          </div>
        )}

        {/* Form Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {/* STEP 1: CLEAN FULL DESIGN */}
          {activeStep === 1 && (
            <div className="max-w-2xl mx-auto space-y-5">
              {/* Campaign Name */}
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  Campaign Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Summer Promo 2026"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              {/* Meta Locked Daily Message Limit */}
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold text-slate-800">Daily Message Limit</span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[9px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                      <LockClosedIcon className="w-2.5 h-2.5" />
                      <span>Meta Locked</span>
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-500 block mt-0.5">
                    Automatically enforced by your WhatsApp Business API tier rating.
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-base font-black text-slate-900 font-mono">
                    {metaDailyLimit.toLocaleString()} msgs/day
                  </span>
                  <span className="text-[9px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded block border border-emerald-200">
                    {formatMessagingTier(businessTierLimit).badge}
                  </span>
                </div>
              </div>

              {/* Gender Dropdown */}
              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-800">
                  Audience Gender
                </label>
                <div className="relative">
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value as "all" | "male" | "female" | "other")}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-900 appearance-none cursor-pointer pr-8"
                  >
                    <option value="all">👥 All Genders ({genderCounts.all} contacts)</option>
                    <option value="male">👨 Male ({genderCounts.male} contacts)</option>
                    <option value="female">👩 Female ({genderCounts.female} contacts)</option>
                    <option value="other">🧑 Other ({genderCounts.other} contacts)</option>
                  </select>
                  <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400 text-xs">
                    ▼
                  </div>
                </div>
              </div>

              {/* Target Age Range (Progress Bar Slider) */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <AdjustmentsHorizontalIcon className="w-3.5 h-3.5 text-purple-600" />
                    <span>Target Age Range</span>
                  </label>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-purple-100 text-purple-800 font-mono">
                    {ageMin} — {ageMax >= 65 ? "65+ Years" : `${ageMax} Years`}
                  </span>
                </div>

                {/* Visual Progress Bar */}
                <div className="relative h-2.5 w-full bg-slate-200 rounded-full overflow-hidden">
                  <div
                    className="absolute h-full bg-gradient-to-r from-purple-600 to-indigo-600 rounded-full"
                    style={{
                      left: `${((ageMin - 18) / (65 - 18)) * 100}%`,
                      width: `${Math.max(4, ((ageMax - ageMin) / (65 - 18)) * 100)}%`,
                    }}
                  />
                </div>

                {/* Sliders */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="flex justify-between text-[10px] text-slate-500 mb-0.5">
                      <span>Min:</span>
                      <span className="font-bold text-purple-700">{ageMin} yrs</span>
                    </div>
                    <input
                      type="range"
                      min="18"
                      max="60"
                      value={ageMin}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        if (val <= ageMax - 2) setAgeMin(val);
                      }}
                      className="w-full accent-purple-600 cursor-pointer"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-[10px] text-slate-500 mb-0.5">
                      <span>Max:</span>
                      <span className="font-bold text-purple-700">{ageMax >= 65 ? "65+ yrs" : `${ageMax} yrs`}</span>
                    </div>
                    <input
                      type="range"
                      min="20"
                      max="65"
                      value={ageMax}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        if (val >= ageMin + 2) setAgeMax(val);
                      }}
                      className="w-full accent-purple-600 cursor-pointer"
                    />
                  </div>
                </div>

                {/* Presets */}
                <div className="flex flex-wrap gap-1 pt-1">
                  {[
                    { label: "All Ages", min: 18, max: 65 },
                    { label: "18-25", min: 18, max: 25 },
                    { label: "26-35", min: 26, max: 35 },
                    { label: "36-50", min: 36, max: 50 },
                    { label: "50+", min: 50, max: 65 },
                  ].map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => {
                        setAgeMin(p.min);
                        setAgeMax(p.max);
                      }}
                      className={`px-2 py-0.5 rounded text-[10px] font-bold border cursor-pointer ${
                        ageMin === p.min && ageMax === p.max
                          ? "bg-purple-700 text-white border-purple-700"
                          : "bg-white text-slate-600 border-slate-200"
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Contact Categories */}
              <div className="space-y-1.5">
                <div className="flex justify-between items-center">
                  <label className="text-xs font-bold text-slate-800 flex items-center gap-1">
                    <TagIcon className="w-3 h-3 text-slate-500" />
                    <span>Contact Categories</span>
                  </label>
                  {availableCategories.length > 0 && (
                    <button
                      type="button"
                      onClick={handleSelectAllCategories}
                      className="text-[10px] font-bold text-emerald-600 hover:underline cursor-pointer"
                    >
                      {selectedCategories.length === availableCategories.length ? "Deselect All" : "Select All"}
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {availableCategories.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => handleToggleCategory(c)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer ${
                        selectedCategories.includes(c)
                          ? "bg-emerald-600 text-white border-emerald-600"
                          : "bg-slate-50 text-slate-700 border-slate-200"
                      }`}
                    >
                      {c} ({categoryCounts[c] || 0})
                    </button>
                  ))}
                </div>
              </div>

              {/* Opt-Out Keywords */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-800">Opt-Out Keywords</label>
                  <span className="text-[10px] text-emerald-700 flex items-center gap-1 font-semibold">
                    <ShieldCheckIcon className="w-3 h-3" />
                    <span>Compliance</span>
                  </span>
                </div>
                <div className="flex flex-wrap gap-1 p-2 rounded-xl border border-slate-200 bg-slate-50">
                  {optOutKeywords.map((kw) => (
                    <span key={kw} className="px-2 py-0.5 rounded bg-white text-xs font-bold border flex items-center gap-1">
                      {kw}
                      <button type="button" onClick={() => handleRemoveKeyword(kw)} className="text-slate-400 hover:text-red-500">×</button>
                    </span>
                  ))}
                  <input
                    type="text"
                    placeholder="Add..."
                    value={newKeyword}
                    onChange={(e) => setNewKeyword(e.target.value)}
                    onKeyDown={handleAddKeyword}
                    className="flex-1 min-w-[80px] bg-transparent text-xs px-1 focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: TEMPLATE & MEDIAS */}
          {activeStep === 2 && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left Display Preview */}
              <div className="lg:col-span-5 space-y-4">
                <div className="rounded-2xl bg-slate-900 p-4 text-white">
                  <span className="text-xs font-bold text-slate-400 block mb-2">
                    WhatsApp Preview
                  </span>
                  <div className="rounded-xl bg-[#0b141a] p-3 text-xs space-y-2">
                    <div className="bg-[#005c4b] text-[#e9edef] p-3 rounded-2xl rounded-tl-xs space-y-1.5">
                      {headerType === "image" && (
                        <div className="aspect-video w-full rounded-lg overflow-hidden bg-slate-800 mb-1 flex items-center justify-center">
                          {headerMediaUrl ? (
                            <img src={headerMediaUrl} alt="Header" className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-slate-400 text-xs gap-1">
                              <PhotoIcon className="w-4 h-4" />
                              <span>Image Header</span>
                            </div>
                          )}
                        </div>
                      )}
                      {headerType === "text" && renderedHeader && (
                        <div className="font-bold border-b border-emerald-700/60 pb-0.5">
                          {renderedHeader}
                        </div>
                      )}
                      <p className="whitespace-pre-wrap">{renderedBody}</p>
                      {templateFooter && (
                        <p className="text-[10px] text-[#8696a0] italic">{templateFooter}</p>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Configuration */}
              <div className="lg:col-span-7 space-y-4">
                <div>
                  <label className="text-xs font-bold text-slate-800 block mb-1">
                    Select Template
                  </label>
                  <div className="grid grid-cols-2 gap-2 max-h-40 overflow-y-auto">
                    {PRESET_TEMPLATES.map((t) => (
                      <div
                        key={t.id}
                        onClick={() => handleSelectTemplate(t)}
                        className={`p-2.5 rounded-xl border text-xs cursor-pointer ${
                          selectedTemplateId === t.id
                            ? "bg-emerald-50 border-emerald-500 font-bold"
                            : "bg-slate-50 border-slate-200"
                        }`}
                      >
                        <span className="truncate block">{t.name}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <span className="text-xs font-bold text-slate-800 block">Header Media</span>
                  <div className="flex gap-1">
                    {[
                      { id: "image", label: "Image", icon: PhotoIcon },
                      { id: "video", label: "Video", icon: VideoCameraIcon },
                      { id: "document", label: "Doc", icon: DocumentTextIcon },
                      { id: "text", label: "Text", icon: ChatBubbleIcon },
                      { id: "none", label: "None", icon: EyeSlashIcon },
                    ].map((f) => {
                      const IconC = f.icon;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setHeaderType(f.id as "text" | "image" | "video" | "document" | "none")}
                          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase flex items-center gap-1 ${
                            headerType === f.id ? "bg-slate-900 text-white" : "bg-white border text-slate-600"
                          }`}
                        >
                          <IconC className="w-2.5 h-2.5" />
                          <span>{f.label}</span>
                        </button>
                      );
                    })}
                  </div>
                  {headerType === "image" && (
                    <input
                      type="url"
                      placeholder="Image URL..."
                      value={headerMediaUrl}
                      onChange={(e) => setHeaderMediaUrl(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-xl border bg-white text-xs"
                    />
                  )}
                </div>

                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <span className="text-xs font-bold text-slate-800 block">
                    Variables ({detectedVariables.length})
                  </span>
                  <div className="space-y-1.5 max-h-32 overflow-y-auto">
                    {detectedVariables.map((vk) => (
                      <div key={vk} className="flex gap-2 items-center text-xs">
                        <span className="font-mono font-bold w-12">{`{{${vk}}}`}:</span>
                        <input
                          type="text"
                          value={variableMappings[vk]?.sampleValue || ""}
                          onChange={(e) => handleVariableSampleChange(vk, e.target.value)}
                          className="flex-1 px-2 py-1 rounded-lg border bg-white text-xs"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: FLOWS */}
          {activeStep === 3 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                    <BoltIcon className="w-4 h-4 text-purple-600" />
                    <span>Connect WhatsApp Chatbot Flow</span>
                  </h3>
                  <p className="text-xs text-slate-500">
                    Select an automation workflow from your account to handle inbound messages.
                  </p>
                </div>
                <input
                  type="text"
                  placeholder="Search flows..."
                  value={flowSearch}
                  onChange={(e) => setFlowSearch(e.target.value)}
                  className="px-3 py-1 rounded-xl border border-slate-200 text-xs w-48 bg-slate-50"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-72 overflow-y-auto">
                <div
                  onClick={() => setSelectedFlowId(null)}
                  className={`p-3.5 rounded-2xl border cursor-pointer ${
                    selectedFlowId === null
                      ? "bg-slate-900 text-white font-bold"
                      : "bg-slate-50 text-slate-700"
                  }`}
                >
                  <span className="text-xs block">No Flow (Standard Broadcast)</span>
                  <span className="text-[10px] opacity-70">Direct one-way outbound message</span>
                </div>

                {userFlows
                  .filter((f) => f.name.toLowerCase().includes(flowSearch.toLowerCase()))
                  .map((flow) => {
                    const isSelected = selectedFlowId === flow.id;
                    return (
                      <div
                        key={flow.id}
                        onClick={() => setSelectedFlowId(flow.id)}
                        className={`p-3.5 rounded-2xl border cursor-pointer flex flex-col justify-between ${
                          isSelected
                            ? "bg-purple-900 text-white font-bold"
                            : "bg-white hover:bg-slate-50 text-slate-800"
                        }`}
                      >
                        <div>
                          <div className="flex justify-between items-center mb-1">
                            <span className="text-xs font-bold truncate">{flow.name}</span>
                            <span className="text-[9px] px-1.5 py-0.5 rounded bg-white/20 uppercase">
                              {flow.status}
                            </span>
                          </div>
                          <p className="text-[11px] opacity-80 line-clamp-2">
                            {flow.description || "Multi-node automation sequence."}
                          </p>
                        </div>
                        <span className="text-[10px] font-mono mt-2 opacity-75">
                          {flow.nodeCount} interactive nodes
                        </span>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}

          {/* STEP 4: CONFIRMATION */}
          {activeStep === 4 && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left Details */}
              <div className="lg:col-span-7 space-y-4">
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs space-y-2">
                  <span className="text-sm font-bold text-slate-900 block flex items-center gap-1.5">
                    <CheckCircleIcon className="w-4 h-4 text-emerald-600" />
                    <span>Campaign Summary</span>
                  </span>
                  <div className="flex justify-between py-1 border-b border-slate-200">
                    <span className="text-slate-400">Name:</span>
                    <span className="font-bold text-slate-900">{name}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-200">
                    <span className="text-slate-400">Daily Message Rate:</span>
                    <span className="font-mono font-bold">{metaDailyLimit.toLocaleString()} msgs/day ({formatMessagingTier(businessTierLimit).badge})</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-200">
                    <span className="text-slate-400">Template:</span>
                    <span className="font-bold">{currentTemplate?.name}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-200">
                    <span className="text-slate-400">Connected Flow:</span>
                    <span className="font-bold text-purple-800">
                      {selectedFlow ? selectedFlow.name : "None (Direct Outbound)"}
                    </span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-slate-400">Age Bracket:</span>
                    <span className="font-mono font-bold text-slate-900">
                      {ageMin === 18 && ageMax >= 65 ? "All Ages" : `${ageMin} - ${ageMax >= 65 ? "65+" : ageMax} yrs`}
                    </span>
                  </div>
                </div>
              </div>

              {/* Right Preview */}
              <div className="lg:col-span-5">
                <div className="rounded-2xl bg-slate-900 p-4 text-white text-xs space-y-2">
                  <span className="font-bold text-slate-400 block">Final Preview</span>
                  <div className="bg-[#005c4b] text-[#e9edef] p-3 rounded-2xl rounded-tl-xs space-y-1">
                    {headerType === "text" && renderedHeader && (
                      <div className="font-bold border-b border-emerald-700/60 pb-0.5">
                        {renderedHeader}
                      </div>
                    )}
                    <p className="whitespace-pre-wrap">{renderedBody}</p>
                    {templateFooter && (
                      <p className="text-[10px] text-[#8696a0] italic">{templateFooter}</p>
                    )}
                  </div>
                  {selectedFlow && (
                    <div className="p-2 rounded-lg bg-purple-950 text-purple-200 text-[10px] flex items-center gap-1.5 font-bold">
                      <BotIcon className="w-3.5 h-3.5" />
                      <span>{selectedFlow.name}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer Controls */}
        <div className="flex items-center justify-between p-4 px-6 border-t border-slate-100 bg-slate-50/50">
          {activeStep > 1 ? (
            <button
              type="button"
              onClick={() => setActiveStep((prev) => (prev - 1) as 1 | 2 | 3)}
              className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-all cursor-pointer"
            >
              Back
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-all cursor-pointer"
            >
              Cancel
            </button>
          )}

          <div className="flex items-center gap-2">
            {activeStep < 4 ? (
              <button
                type="button"
                onClick={() => {
                  if (activeStep === 1 && !name.trim()) {
                    setError("Campaign name is required.");
                    return;
                  }
                  setError(null);
                  setActiveStep((prev) => (prev + 1) as 2 | 3 | 4);
                }}
                className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-all cursor-pointer"
              >
                Next Step
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleFinalSubmit("schedule_later")}
                  disabled={isPending}
                  className="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5"
                >
                  <CalendarIcon className="w-3.5 h-3.5 text-slate-600" />
                  <span>Schedule Later</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleFinalSubmit("launch_now")}
                  disabled={isPending}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all shadow-md shadow-emerald-600/20 cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                >
                  <RocketIcon className="w-3.5 h-3.5 text-white" />
                  <span>{isPending ? "Launching..." : isEditing ? "Update & Launch" : "Launch Campaign"}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
