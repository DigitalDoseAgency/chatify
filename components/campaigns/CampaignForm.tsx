"use client";

import React, {
  useState,
  useEffect,
  useTransition,
  useMemo,
  useRef,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  type Campaign,
  type Contact,
  type BusinessCredential,
} from "@/lib/db/schema";
import { type MetaTemplate } from "@/lib/meta/templates";
import { type FlowSummary } from "@/lib/types/flows";
import { formatMessagingTier } from "@/lib/meta/constants";
import {
  createCampaignAction,
  updateCampaignAction,
  launchCampaignAction,
  type CampaignInput,
} from "@/app/(dashboard)/campaigns/actions";
import { PhoneMockupFrame } from "@/components/common/PhoneMockupFrame";
import {
  RocketIcon,
  CalendarIcon,
  ClockIcon,
  UsersIcon,
  PhotoIcon,
  VideoCameraIcon,
  DocumentTextIcon,
  ChatBubbleIcon,
  BoltIcon,
  TagIcon,
  LockClosedIcon,
  AdjustmentsSlidersIcon,
  SparklesIcon,
  MagnifyingGlassIcon,
  FolderIcon,
  ArrowPathIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CheckIcon,
  XMarkIcon,
  Cog6ToothIcon,
  NoSymbolIcon,
  UserIcon,
  PhoneIcon,
} from "./CampaignIcons";

export interface CampaignFormProps {
  campaign?: Campaign | null;
  contacts?: Contact[];
  credential?: BusinessCredential | null;
  metaTemplates?: MetaTemplate[];
  flows?: FlowSummary[];
}

export interface UnifiedTemplate {
  id: string;
  name: string;
  isMeta: boolean;
  category: string;
  status: string;
  headerType: "text" | "image" | "video" | "document" | "none";
  header: string;
  body: string;
  footer: string;
  buttons: string[];
  variables: string[];
}

const DEFAULT_OPT_OUT_KEYWORDS = [
  "STOP",
  "UNSUBSCRIBE",
  "OPT OUT",
  "OPTOUT",
  "CANCEL",
  "QUIT",
  "END",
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

export default function CampaignForm({
  campaign,
  contacts = [],
  credential,
  metaTemplates = [],
  flows = [],
}: CampaignFormProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isPending, startTransition] = useTransition();
  const isEditing = Boolean(campaign);
  const [activeStep, setActiveStep] = useState<1 | 2 | 3 | 4>(1);

  // Meta Daily Limit
  const metaDailyLimit = useMemo(() => {
    return getMetaDailyLimit(credential?.messageLimitByMeta);
  }, [credential?.messageLimitByMeta]);

  // Form State - Step 1
  const [name, setName] = useState(campaign?.name || "");
  const [dailyLimit, setDailyLimit] = useState<number>(() => {
    if (campaign?.dailyLimit) return campaign.dailyLimit;
    return getMetaDailyLimit(credential?.messageLimitByMeta);
  });

  // Sync daily limit with Meta credentials if creating new campaign
  useEffect(() => {
    if (!campaign?.dailyLimit && credential?.messageLimitByMeta) {
      setDailyLimit(getMetaDailyLimit(credential.messageLimitByMeta));
    }
  }, [credential?.messageLimitByMeta, campaign?.dailyLimit]);

  // Schedule Date
  const [scheduledDate, setScheduledDate] = useState<string>(() => {
    if (campaign?.scheduledAt) {
      return new Date(campaign.scheduledAt).toISOString().slice(0, 10);
    }
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().slice(0, 10);
  });

  // Audience Gender
  const [gender, setGender] = useState<"all" | "male" | "female" | "other">(
    (campaign?.gender as "all" | "male" | "female" | "other") || "all",
  );

  // Target Age Range (Slider: 18 to 80+)
  const [ageMin, setAgeMin] = useState<number>(() => {
    if (!campaign?.ageRange || campaign.ageRange === "all") return 18;
    const parts = campaign.ageRange.split("-");
    return Number(parts[0]) || 18;
  });
  const [ageMax, setAgeMax] = useState<number>(() => {
    if (!campaign?.ageRange || campaign.ageRange === "all") return 65;
    const parts = campaign.ageRange.split("-");
    return Number(parts[1]) || 65;
  });

  // Contact Categories
  const [selectedCategories, setSelectedCategories] = useState<string[]>(() => {
    if (Array.isArray(campaign?.category) && campaign.category.length > 0) {
      return campaign.category as string[];
    }
    return ["Test"];
  });

  // Direct Phone Numbers (Custom Targeted Numbers)
  const [customPhoneNumbers, setCustomPhoneNumbers] = useState<string[]>(() => {
    const data = (campaign?.whatsappTemplateData as Record<string, unknown>) || {};
    if (Array.isArray(data.customPhoneNumbers)) {
      return (data.customPhoneNumbers as string[]).map(String).filter(Boolean);
    }
    return [];
  });
  const [newPhoneNumber, setNewPhoneNumber] = useState("");
  const [phoneInputError, setPhoneInputError] = useState<string | null>(null);

  // Opt Out Keywords
  const [optOutKeywords, setOptOutKeywords] = useState<string[]>(() => {
    if (campaign?.optOutKeywords && campaign.optOutKeywords.length > 0) {
      return campaign.optOutKeywords;
    }
    return [...DEFAULT_OPT_OUT_KEYWORDS];
  });
  const [newKeyword, setNewKeyword] = useState("");

  // Step 2 Media & Template State
  const [isUploadingMedia, setIsUploadingMedia] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Convert Meta templates only (No static/hardcoded presets)
  const allTemplates = useMemo<UnifiedTemplate[]>(() => {
    const sorted = [...metaTemplates].sort((a, b) => {
      const aApp = a.status?.toUpperCase() === "APPROVED";
      const bApp = b.status?.toUpperCase() === "APPROVED";
      if (aApp && !bApp) return -1;
      if (!aApp && bApp) return 1;
      return a.name.localeCompare(b.name);
    });

    return sorted.map((mt) => {
      const headerComp = mt.components?.find((c) => c.type === "HEADER");
      const bodyComp = mt.components?.find((c) => c.type === "BODY");
      const footerComp = mt.components?.find((c) => c.type === "FOOTER");
      const buttonsComp = mt.components?.find((c) => c.type === "BUTTONS");

      let hType: "text" | "image" | "video" | "document" | "none" = "none";
      if (headerComp?.format) {
        const f = headerComp.format.toLowerCase();
        if (f === "text") hType = "text";
        else if (f === "image") hType = "image";
        else if (f === "video") hType = "video";
        else if (f === "document") hType = "document";
      }

      const bodyText = bodyComp?.text || "";
      const headerText = headerComp?.text || "";
      const allVars = Array.from(
        new Set([
          ...extractVariablesFromText(headerText),
          ...extractVariablesFromText(bodyText),
        ]),
      );

      const buttonLabels = (buttonsComp?.buttons || []).map(
        (b) => b.text || "Hi",
      );

      return {
        id: `meta_${mt.id || mt.name}`,
        name: mt.name,
        isMeta: true,
        category: mt.category || "MARKETING",
        status: mt.status || "APPROVED",
        headerType: hType,
        header: headerText,
        body: bodyText,
        footer: footerComp?.text || "",
        buttons: buttonLabels,
        variables: allVars,
      };
    });
  }, [metaTemplates]);

  const initialTemplateData =
    (campaign?.whatsappTemplateData as Record<string, unknown>) || {};
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(() => {
    if (initialTemplateData.templateName) {
      const found = allTemplates.find(
        (t) => t.name === initialTemplateData.templateName,
      );
      if (found) return found.id;
    }
    return allTemplates[0]?.id || "";
  });

  const [headerType, setHeaderType] = useState<
    "text" | "image" | "video" | "document" | "none"
  >(
    (initialTemplateData.headerType as
      | "text"
      | "image"
      | "video"
      | "document"
      | "none") ||
      allTemplates[0]?.headerType ||
      "none",
  );
  const [headerMediaUrl, setHeaderMediaUrl] = useState<string>(() => {
    if (initialTemplateData.headerMediaUrl) {
      return initialTemplateData.headerMediaUrl as string;
    }
    return "";
  });
  const [headerMediaId, setHeaderMediaId] = useState<string>(() => {
    if (initialTemplateData.headerMediaId) {
      return initialTemplateData.headerMediaId as string;
    }
    return "";
  });
  const [headerFilename, setHeaderFilename] = useState<string>(() => {
    if (initialTemplateData.headerFilename) {
      return initialTemplateData.headerFilename as string;
    }
    return "";
  });

  const [templateHeader, setTemplateHeader] = useState(
    (initialTemplateData.header as string) || allTemplates[0]?.header || "",
  );
  const [templateBody, setTemplateBody] = useState(
    (initialTemplateData.body as string) || allTemplates[0]?.body || "",
  );
  const [templateFooter, setTemplateFooter] = useState(
    (initialTemplateData.footer as string) || allTemplates[0]?.footer || "",
  );
  const [templateButtons, setTemplateButtons] = useState<string[]>(
    Array.isArray(initialTemplateData.buttons)
      ? (initialTemplateData.buttons as string[])
      : allTemplates[0]?.buttons || [],
  );

  const [templateSearch, setTemplateSearch] = useState("");
  const [templateFilter, setTemplateFilter] = useState<string>("all");

  // Step 2 Modal Configure State
  const [isConfigModalOpen, setIsConfigModalOpen] = useState(false);

  // Step 3: Flows State
  const [selectedFlowId, setSelectedFlowId] = useState<string | null>(
    initialTemplateData.flowId ? String(initialTemplateData.flowId) : null,
  );
  const [flowSearch, setFlowSearch] = useState("");

  // Dynamic Variable Mappings
  const [variableMappings, setVariableMappings] = useState<
    Record<string, { source: string; sampleValue: string }>
  >(() => {
    const rawVars =
      (campaign?.whatsappTemplateVariables as Record<string, unknown>) || {};
    const initMap: Record<string, { source: string; sampleValue: string }> = {};

    Object.entries(rawVars).forEach(([k, v]) => {
      const valStr = String(v);
      let src = "custom";
      if (valStr.includes("contact.name")) src = "name";
      else if (valStr.includes("contact.category")) src = "category";
      else if (valStr.includes("contact.company")) src = "company";
      else if (valStr.includes("contact.phoneNumber")) src = "phone";

      initMap[k] = {
        source: src,
        sampleValue: valStr.replace(/\{\{contact\.|\}\}/g, ""),
      };
    });

    if (!initMap["1"]) initMap["1"] = { source: "name", sampleValue: "Name" };
    if (!initMap["2"])
      initMap["2"] = { source: "category", sampleValue: "VIP Customer" };

    return initMap;
  });

  const [error, setError] = useState<string | null>(null);

  // Sync initial selection when allTemplates loads
  useEffect(() => {
    if (
      (!selectedTemplateId ||
        !allTemplates.some((t) => t.id === selectedTemplateId)) &&
      allTemplates.length > 0
    ) {
      const first = allTemplates[0];
      setSelectedTemplateId(first.id);
      setHeaderType(first.headerType);
      setTemplateHeader(first.header);
      setTemplateBody(first.body);
      setTemplateFooter(first.footer);
      setTemplateButtons([...first.buttons]);
    }
  }, [allTemplates, selectedTemplateId]);

  // Available categories
  const availableCategories = useMemo(() => {
    const cats = new Set<string>(["Test"]);
    contacts.forEach((c) => {
      if (c.category && c.category.trim()) cats.add(c.category.trim());
    });
    return Array.from(cats);
  }, [contacts]);

  // Detected variables in current template
  const detectedVariables = useMemo(() => {
    const combined = `${templateHeader} ${templateBody}`;
    return extractVariablesFromText(combined);
  }, [templateHeader, templateBody]);

  // Rendered preview body with values interpolated
  const renderedBody = useMemo(() => {
    let text = templateBody;
    for (const [key, mapping] of Object.entries(variableMappings)) {
      const val = mapping.sampleValue || `Name`;
      const regex = new RegExp(`\\{\\{\\s*${key}\\s*\\}\\}`, "gi");
      text = text.replace(regex, val);
    }
    return text;
  }, [templateBody, variableMappings]);

  // Rendered preview header with dynamic values interpolated
  const renderedHeader = useMemo(() => {
    let text = templateHeader;
    for (const [key, mapping] of Object.entries(variableMappings)) {
      const val = mapping.sampleValue || `Name`;
      const regex = new RegExp(`\\{\\{\\s*${key}\\s*\\}\\}`, "gi");
      text = text.replace(regex, val);
    }
    return text;
  }, [templateHeader, variableMappings]);

  // Current selected template
  const currentTemplate = useMemo(() => {
    return (
      allTemplates.find((t) => t.id === selectedTemplateId) ||
      allTemplates[0] ||
      null
    );
  }, [allTemplates, selectedTemplateId]);

  const selectedFlow = useMemo(() => {
    if (!selectedFlowId) return null;
    return flows.find((f) => f.id === selectedFlowId) || null;
  }, [flows, selectedFlowId]);

  const matchedContacts = useMemo(() => {
    const filteredFromDb = contacts.filter((c) => {
      if (!c.phoneNumber || !c.phoneNumber.trim()) return false;
      if (
        selectedCategories.length > 0 &&
        (!c.category || !selectedCategories.includes(c.category.trim()))
      ) {
        return false;
      }
      if (
        gender !== "all" &&
        c.gender &&
        c.gender.toLowerCase() !== gender.toLowerCase()
      ) {
        return false;
      }
      const contactAge = (c as Record<string, unknown>).age;
      if (
        contactAge !== null &&
        contactAge !== undefined &&
        contactAge !== ""
      ) {
        const numAge = Number(contactAge);
        if (!isNaN(numAge)) {
          if (numAge < ageMin || (ageMax < 80 && numAge > ageMax)) return false;
        }
      }
      return true;
    });

    const phoneMap = new Map<string, Contact>();
    filteredFromDb.forEach((c) => {
      phoneMap.set(c.phoneNumber.trim(), c);
    });

    if (customPhoneNumbers.length > 0) {
      customPhoneNumbers.forEach((rawNum) => {
        const trimmed = rawNum.trim();
        if (!trimmed) return;
        if (!phoneMap.has(trimmed)) {
          const existing = contacts.find(
            (c) => c.phoneNumber?.trim() === trimmed,
          );
          if (existing) {
            phoneMap.set(trimmed, existing);
          } else {
            phoneMap.set(trimmed, {
              id: `custom_${trimmed}`,
              userId: credential?.userId || "custom",
              name: trimmed,
              phoneNumber: trimmed,
              category: "Direct Entry",
              gender: null,
              email: null,
              company: null,
              tags: null,
              status: "active",
              createdAt: new Date(),
              updatedAt: new Date(),
            } as unknown as Contact);
          }
        }
      });
    }

    return Array.from(phoneMap.values());
  }, [
    contacts,
    selectedCategories,
    gender,
    ageMin,
    ageMax,
    customPhoneNumbers,
    credential?.userId,
  ]);

  const matchedContactsCount = useMemo(() => {
    return matchedContacts.length;
  }, [matchedContacts]);

  const previewContacts = useMemo(() => {
    return matchedContacts.slice(0, 10);
  }, [matchedContacts]);

  const filteredFlows = useMemo(() => {
    return flows.filter((f) => {
      if (flowSearch.trim()) {
        const q = flowSearch.toLowerCase();
        return (
          f.name.toLowerCase().includes(q) ||
          (f.description && f.description.toLowerCase().includes(q)) ||
          (Array.isArray(f.triggers) &&
            f.triggers.some((k: string) => k.toLowerCase().includes(q)))
        );
      }
      return true;
    });
  }, [flows, flowSearch]);

  const filteredTemplates = useMemo(() => {
    return allTemplates.filter((t) => {
      if (
        templateFilter !== "all" &&
        t.category.toLowerCase() !== templateFilter.toLowerCase()
      ) {
        return false;
      }
      if (templateSearch.trim()) {
        const q = templateSearch.toLowerCase();
        return (
          t.name.toLowerCase().includes(q) ||
          t.body.toLowerCase().includes(q) ||
          t.category.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [allTemplates, templateFilter, templateSearch]);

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
      ]),
    );

    const newMap: Record<string, { source: string; sampleValue: string }> = {
      ...variableMappings,
    };

    detected.forEach((v) => {
      if (!newMap[v]) {
        if (v === "1" || v.toLowerCase().includes("name")) {
          newMap[v] = { source: "name", sampleValue: "Name" };
        } else if (v === "2" || v.toLowerCase().includes("category")) {
          newMap[v] = { source: "category", sampleValue: "VIP Customer" };
        } else {
          newMap[v] = { source: "custom", sampleValue: `Value ${v}` };
        }
      }
    });

    setVariableMappings(newMap);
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

  const handleAttributeTagClick = (
    varKey: string,
    attr: "name" | "phone" | "category",
  ) => {
    let sample = "Name";
    if (attr === "name") sample = "Name";
    else if (attr === "phone") sample = "+1 555-0199";
    else if (attr === "category") sample = "VIP Member";

    setVariableMappings({
      ...variableMappings,
      [varKey]: { source: attr, sampleValue: sample },
    });
  };

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsUploadingMedia(true);
    setUploadError(null);

    const formData = new FormData();
    formData.append("files", files[0]);

    try {
      const res = await fetch("/api/medias/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (res.ok && data.success && data.data && data.data.length > 0) {
        const uploaded = data.data[0];
        setHeaderMediaId(uploaded.filename);
        setHeaderFilename(uploaded.filename);
        setHeaderMediaUrl(uploaded.url || `/api/medias/${uploaded.filename}`);
      } else {
        setUploadError(data.error || "Failed to upload image.");
      }
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : "Error uploading file.",
      );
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
    setSelectedCategories([...availableCategories]);
  };

  const handleClearCategories = () => {
    setSelectedCategories([]);
  };

  const normalizePhoneNumber = (raw: string): string => {
    const trimmed = raw.trim();
    const hasPlus = trimmed.startsWith("+");
    const digitsOnly = trimmed.replace(/\D/g, "");
    return hasPlus ? `+${digitsOnly}` : digitsOnly;
  };

  const handleAddPhoneNumber = (
    e?: React.FormEvent | React.KeyboardEvent | React.MouseEvent,
  ) => {
    if (e) {
      if ("key" in e && e.key !== "Enter") return;
      e.preventDefault();
    }
    if (!newPhoneNumber.trim()) return;

    const rawTokens = newPhoneNumber.split(/[\s,;\n\r]+/);
    const added: string[] = [];
    const invalid: string[] = [];

    rawTokens.forEach((token) => {
      const trimmed = token.trim();
      if (!trimmed) return;
      const cleaned = normalizePhoneNumber(trimmed);
      const digitsCount = cleaned.replace(/\D/g, "").length;
      if (digitsCount >= 7 && digitsCount <= 16) {
        if (!customPhoneNumbers.includes(cleaned) && !added.includes(cleaned)) {
          added.push(cleaned);
        }
      } else {
        invalid.push(trimmed);
      }
    });

    if (invalid.length > 0) {
      setPhoneInputError(
        `Invalid phone format: ${invalid.slice(0, 3).join(", ")}${invalid.length > 3 ? "..." : ""}. Enter 7-15 digits (e.g. +919876543210).`,
      );
      return;
    }

    if (added.length > 0) {
      setCustomPhoneNumbers((prev) => [...prev, ...added]);
      setNewPhoneNumber("");
      setPhoneInputError(null);
    } else {
      setPhoneInputError("Number(s) already added.");
    }
  };

  const handleRemovePhoneNumber = (phone: string) => {
    setCustomPhoneNumbers((prev) => prev.filter((p) => p !== phone));
  };

  const handleClearCustomPhoneNumbers = () => {
    setCustomPhoneNumbers([]);
    setPhoneInputError(null);
  };

  const handleAddKeyword = (e?: React.KeyboardEvent | React.MouseEvent) => {
    if (e && "key" in e && e.key !== "Enter") return;
    if (e) e.preventDefault();
    const clean = newKeyword.trim().toUpperCase();
    if (clean && !optOutKeywords.includes(clean)) {
      setOptOutKeywords([...optOutKeywords, clean]);
      setNewKeyword("");
    }
  };

  const handleRemoveKeyword = (kw: string) => {
    setOptOutKeywords(optOutKeywords.filter((k) => k !== kw));
  };

  const handleResetKeywords = () => {
    setOptOutKeywords([...DEFAULT_OPT_OUT_KEYWORDS]);
  };

  // Submit Handler
  const handleFinalSubmit = (mode: "launch_now" | "schedule_later") => {
    setError(null);

    if (!name.trim()) {
      setError("Campaign name is required.");
      setActiveStep(1);
      return;
    }

    if (!currentTemplate) {
      setError("Please select a verified WhatsApp template before launching.");
      setActiveStep(2);
      return;
    }

    if (
      currentTemplate.status &&
      currentTemplate.status.toUpperCase() !== "APPROVED"
    ) {
      setError(
        `Template "${currentTemplate.name}" is currently ${currentTemplate.status}. Broadcast messages can only be sent using approved templates.`,
      );
      setActiveStep(2);
      return;
    }

    if (matchedContactsCount === 0 && customPhoneNumbers.length === 0) {
      setError(
        "No matching recipient contacts found. Please import contacts or adjust demographic filters before creating a broadcast campaign."
      );
      setActiveStep(1);
      return;
    }

    let finalScheduledAt: string | null = null;
    let finalStatus: "active" | "pending" = "pending";

    if (mode === "schedule_later") {
      finalStatus = "pending";
      if (scheduledDate) {
        finalScheduledAt = new Date(`${scheduledDate}T09:00:00`).toISOString();
      } else {
        const target = new Date();
        target.setDate(target.getDate() + 1);
        target.setHours(9, 0, 0, 0);
        finalScheduledAt = target.toISOString();
      }
    } else {
      finalStatus = "active";
      finalScheduledAt = null;
    }

    const templateVarsMap: Record<string, string> = {};
    Object.entries(variableMappings).forEach(([k, val]) => {
      if (val.source === "name") templateVarsMap[k] = "{{contact.name}}";
      else if (val.source === "category")
        templateVarsMap[k] = "{{contact.category}}";
      else if (val.source === "company")
        templateVarsMap[k] = "{{contact.company}}";
      else if (val.source === "phone")
        templateVarsMap[k] = "{{contact.phoneNumber}}";
      else templateVarsMap[k] = val.sampleValue || `{{${k}}}`;
    });

    const payload: CampaignInput = {
      name: name.trim(),
      dailyLimit: Number(metaDailyLimit) || 250,
      scheduledAt: finalScheduledAt,
      optOutKeywords,
      category: selectedCategories.length > 0 ? selectedCategories : null,
      gender,
      ageRange: ageMin === 18 && ageMax >= 65 ? null : `${ageMin}-${ageMax}`,
      status: finalStatus,
      whatsappTemplateData: {
        templateName: currentTemplate.name,
        category: currentTemplate.category || "MARKETING",
        language: (currentTemplate as any).language || "en_US",
        components: (currentTemplate as any).components || undefined,
        headerType,
        header: templateHeader,
        headerMediaUrl:
          headerType !== "text" && headerType !== "none"
            ? headerMediaUrl
            : undefined,
        headerMediaId:
          headerType !== "text" && headerType !== "none"
            ? headerMediaId
            : undefined,
        headerFilename:
          headerType !== "text" && headerType !== "none"
            ? headerFilename
            : undefined,
        body: templateBody,
        footer: templateFooter,
        buttons: templateButtons,
        flowId: selectedFlow?.id || null,
        flowName: selectedFlow?.name || null,
        customPhoneNumbers:
          customPhoneNumbers.length > 0 ? customPhoneNumbers : undefined,
      },
      whatsappTemplateVariables: templateVarsMap,
    };

    startTransition(async () => {
      if (isEditing && campaign) {
        const res = await updateCampaignAction(campaign.id, payload);
        if (!res.success) {
          setError(res.error || "Failed to update campaign.");
        } else {
          if (mode === "launch_now") {
            const launchRes = await launchCampaignAction(campaign.id);
            if (!launchRes.success) {
              setError(launchRes.error || "Campaign saved, but failed to start broadcast queue.");
              return;
            }
          }
          router.push("/campaigns");
          router.refresh();
        }
      } else {
        const res = await createCampaignAction(payload);
        if (!res.success) {
          setError(res.error || "Failed to create campaign.");
        } else {
          if (mode === "launch_now" && res.data?.id) {
            const launchRes = await launchCampaignAction(res.data.id);
            if (!launchRes.success) {
              setError(launchRes.error || "Campaign created, but failed to start broadcast queue.");
              return;
            }
          }
          router.push("/campaigns");
          router.refresh();
        }
      }
    });
  };

  return (
    <div className=" mx-auto space-y-4 animate-in fade-in duration-200 pb-16">
      {/* 1. TOP HEADER BOX */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-4 px-5 shadow-xs flex items-center gap-3.5">
        <button
          type="button"
          onClick={() => router.push("/campaigns")}
          className="w-8 h-8 rounded-lg border border-slate-200 hover:border-emerald-300 hover:bg-emerald-50 flex items-center justify-center text-slate-600 hover:text-emerald-800 transition-all cursor-pointer shrink-0 shadow-2xs"
          title="Back to Campaigns"
        >
          <ChevronLeftIcon className="w-4 h-4" />
        </button>

        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-bold text-emerald-950 tracking-tight">
              Create New Campaign
            </h1>
            <span className="px-2.5 py-0.5 rounded-md text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200/70 font-mono">
              Step {activeStep} of 4
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Configure audience targeting, select template, attach interactive flows, and launch.
          </p>
        </div>
      </div>

      {/* 2. STEPPER CARD */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-2 sm:p-2.5 shadow-xs">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
          {[
            { step: 1, title: "Setup", subtitle: "Audience & Timing" },
            { step: 2, title: "Template", subtitle: "Message & Variables" },
            { step: 3, title: "Flows", subtitle: "Chatbot (Optional)" },
            { step: 4, title: "Confirmation", subtitle: "Review & Launch" },
          ].map((s) => {
            const isActive = activeStep === s.step;
            const isCompleted = activeStep > s.step;
            return (
              <button
                key={s.step}
                type="button"
                onClick={() => setActiveStep(s.step as 1 | 2 | 3 | 4)}
                className={`p-2.5 px-3 rounded-lg text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                  isActive
                    ? "bg-[#075e54] text-white shadow-xs font-bold"
                    : isCompleted
                      ? "hover:bg-slate-50 text-slate-800"
                      : "hover:bg-slate-50 text-slate-400"
                }`}
              >
                <div
                  className={`w-6 h-6 rounded-md flex items-center justify-center font-bold text-xs shrink-0 ${
                    isActive
                      ? "bg-white/20 text-white"
                      : isCompleted
                        ? "bg-emerald-100 text-emerald-800 font-bold"
                        : "bg-slate-100 text-slate-400"
                  }`}
                >
                  {isCompleted ? <CheckIcon className="w-3.5 h-3.5" /> : s.step}
                </div>
                <div className="min-w-0">
                  <div
                    className={`text-sm font-semibold leading-tight truncate ${
                      isActive
                        ? "text-white"
                        : isCompleted
                          ? "text-emerald-950"
                          : "text-slate-500"
                    }`}
                  >
                    {s.title}
                  </div>
                  <div
                    className={`text-xs leading-tight truncate mt-0.5 ${
                      isActive ? "text-emerald-100" : "text-slate-400"
                    }`}
                  >
                    {s.subtitle}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Error Alert */}
      {error && (
        <div className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center justify-between">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            className="text-rose-500 font-bold hover:text-rose-800 cursor-pointer"
          >
            <XMarkIcon className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ========================================================= */}
      {/* STEP 1: CAMPAIGN SETUP */}
      {/* ========================================================= */}
      {activeStep === 1 && (
        <div className="bg-white rounded-xl border border-slate-200/90 shadow-xs p-5 sm:p-7 space-y-5">
          {/* Header with Live Audience Badge */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <AdjustmentsSlidersIcon className="w-5 h-5 text-emerald-600" />
                <h2 className="text-lg font-bold text-emerald-950 tracking-tight">
                  Campaign Setup & Audience
                </h2>
              </div>
              <p className="text-sm text-slate-600 leading-relaxed">
                Configure your broadcast parameters, schedule, and targeted customer segments.
              </p>
            </div>
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200/80 text-emerald-800 text-xs font-semibold self-start sm:self-auto shadow-2xs">
              <UsersIcon className="w-3.5 h-3.5 text-emerald-600" />
              <span>
                Target Audience: <strong className="font-mono text-emerald-950">{matchedContacts.length}</strong> contacts
              </span>
            </div>
          </div>

          {/* Field 1: Campaign Name * */}
          <div className="space-y-1.5">
            <label className="text-sm font-semibold text-slate-800 block">
              Campaign Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Summer VIP Product Launch"
              className="w-full px-4 py-2.5 rounded-lg border border-slate-200 bg-slate-50/70 text-sm text-emerald-950 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/10 transition-all font-normal"
            />
          </div>

          {/* Field 2: Daily Message Limit */}
          <div className="space-y-1.5">
            <div className="flex justify-between items-center text-xs">
              <label className="text-sm font-semibold text-slate-800 flex items-center gap-1.5">
                <span>Daily Message Limit</span>
                <span className="px-2 py-0.5 rounded-md text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
                  <CheckIcon className="w-3 h-3 text-emerald-600" />
                  <span>Sending Tier</span>
                </span>
              </label>
              <span className="text-emerald-700 font-mono text-xs font-bold">
                {formatMessagingTier(credential?.messageLimitByMeta).badge}
              </span>
            </div>
            <div className="relative flex items-center">
              <input
                type="text"
                readOnly
                disabled
                value={`${metaDailyLimit.toLocaleString()} messages / day (${formatMessagingTier(credential?.messageLimitByMeta).display})`}
                className="w-full px-4 py-2.5 rounded-lg border border-slate-200 bg-slate-100/80 text-sm text-slate-700 font-medium cursor-not-allowed select-none pr-32 shadow-xs"
              />
              <div className="absolute right-3 flex items-center gap-1 text-xs text-slate-500 font-medium pointer-events-none">
                <LockClosedIcon className="w-3.5 h-3.5 text-emerald-600" />
                <span>Standard Limit</span>
              </div>
            </div>
          </div>

          {/* Field 4 & 5: Audience Gender & Target Age Range */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Audience Gender */}
            <div className="space-y-1.5">
              <label className="text-sm font-semibold text-slate-800 block">
                Audience Gender
              </label>
              <div className="relative">
                <select
                  value={gender}
                  onChange={(e) =>
                    setGender(
                      e.target.value as "all" | "male" | "female" | "other",
                    )
                  }
                  className="w-full px-4 py-2.5 rounded-lg border border-slate-200 bg-slate-50/70 text-sm text-emerald-950 focus:bg-white focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/10 transition-all appearance-none cursor-pointer pr-10 font-medium"
                >
                  <option value="all">All Genders</option>
                  <option value="male">Male Only</option>
                  <option value="female">Female Only</option>
                  <option value="other">Other</option>
                </select>
                <div className="absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                  <ChevronDownIcon className="w-4 h-4" />
                </div>
              </div>
            </div>

            {/* Target Age Range */}
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <label className="text-sm font-semibold text-slate-800">
                  Target Age Range
                </label>
                <span className="px-2.5 py-0.5 rounded-md text-xs font-semibold border border-slate-200 bg-slate-50 text-slate-700 font-mono">
                  {ageMin} - {ageMax >= 80 ? "80+" : ageMax} years
                </span>
              </div>

              {/* Min & Max Inputs for Exact Precise Control */}
              <div className="grid grid-cols-2 gap-2">
                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50/70 text-xs">
                  <span className="text-slate-500 text-xs font-medium">
                    Min:
                  </span>
                  <input
                    type="number"
                    min="18"
                    max={ageMax - 1}
                    value={ageMin}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      if (v >= 18 && v < ageMax) setAgeMin(v);
                    }}
                    className="w-full bg-transparent text-emerald-950 font-semibold focus:outline-none text-sm font-mono"
                  />
                  <span className="text-slate-500 text-xs">yrs</span>
                </div>

                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50/70 text-xs">
                  <span className="text-slate-500 text-xs font-medium">
                    Max:
                  </span>
                  <input
                    type="number"
                    min={ageMin + 1}
                    max="80"
                    value={ageMax}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      if (v > ageMin && v <= 80) setAgeMax(v);
                    }}
                    className="w-full bg-transparent text-emerald-950 font-semibold focus:outline-none text-sm font-mono"
                  />
                  <span className="text-slate-500 text-xs">yrs</span>
                </div>
              </div>

              {/* Progress Slider Track */}
              <div className="pt-1.5 pb-1 space-y-1">
                <div className="relative h-1.5 w-full bg-slate-200 rounded-full flex items-center">
                  <div
                    className="absolute h-1.5 bg-[#075e54] rounded-full transition-all"
                    style={{
                      left: `${((ageMin - 18) / (80 - 18)) * 100}%`,
                      width: `${Math.max(2, ((ageMax - ageMin) / (80 - 18)) * 100)}%`,
                    }}
                  />
                  <input
                    type="range"
                    min="18"
                    max="80"
                    value={ageMin}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (val <= ageMax - 1) setAgeMin(val);
                    }}
                    className="absolute w-full h-1.5 appearance-none bg-transparent pointer-events-auto cursor-pointer accent-[#075e54]"
                    style={{ zIndex: ageMin > 45 ? 25 : 20 }}
                  />
                  <input
                    type="range"
                    min="18"
                    max="80"
                    value={ageMax}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (val >= ageMin + 1) setAgeMax(val);
                    }}
                    className="absolute w-full h-1.5 appearance-none bg-transparent pointer-events-auto cursor-pointer accent-[#075e54]"
                    style={{ zIndex: 21 }}
                  />
                </div>
                <div className="flex justify-between text-xs text-slate-500 pt-0.5">
                  <span>18 yrs</span>
                  <span>80+ yrs</span>
                </div>
              </div>

              {/* Quick Age Presets */}
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                <span className="text-xs text-slate-500 font-medium">
                  Presets:
                </span>
                {[
                  { label: "All ", min: 18, max: 80 },
                  { label: "18-25", min: 18, max: 25 },
                  { label: "26-40", min: 26, max: 40 },
                  { label: "41-60", min: 41, max: 60 },
                  { label: "60+", min: 60, max: 80 },
                ].map((p) => {
                  const isPActive = ageMin === p.min && ageMax === p.max;
                  return (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => {
                        setAgeMin(p.min);
                        setAgeMax(p.max);
                      }}
                      className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                        isPActive
                          ? "bg-[#075e54] text-white shadow-2xs"
                          : "bg-slate-100 hover:bg-slate-200 text-slate-700"
                      }`}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Field 6: Contact Categories * */}
          <div className="space-y-2 pt-1">
            <div className="flex justify-between items-start">
              <div>
                <label className="text-sm font-semibold text-slate-800 flex items-center gap-1.5">
                  <UsersIcon className="w-4 h-4 text-slate-600" />
                  <span>Target Contact Categories</span>
                </label>
                <p className="text-xs text-slate-500 mt-0.5">
                  Select target segments to include in this broadcast.
                </p>
              </div>
              <div className="flex items-center gap-3 text-xs">
                <button
                  type="button"
                  onClick={handleSelectAllCategories}
                  className="text-emerald-700 hover:text-emerald-900 font-semibold cursor-pointer underline underline-offset-2"
                >
                  Select All
                </button>
                <button
                  type="button"
                  onClick={handleClearCategories}
                  className="text-slate-500 hover:text-slate-700 font-semibold cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              {availableCategories.map((cat) => {
                const isSelected = selectedCategories.includes(cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => handleToggleCategory(cat)}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                      isSelected
                        ? "bg-[#075e54] text-white shadow-xs"
                        : "bg-slate-100 hover:bg-slate-200 text-slate-700"
                    }`}
                  >
                    {isSelected && (
                      <CheckIcon className="w-3.5 h-3.5 text-white" />
                    )}
                    <span>{cat}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Field 7: Direct Phone Numbers */}
          <div className="space-y-2 pt-2 border-t border-slate-100">
            <div className="flex justify-between items-start">
              <div>
                <div className="flex items-center gap-2">
                  <PhoneIcon className="w-4 h-4 text-slate-600" />
                  <label className="text-sm font-semibold text-slate-800">
                    Direct Phone Numbers (Optional)
                  </label>
                  {customPhoneNumbers.length > 0 && (
                    <span className="px-2 py-0.5 rounded-md text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/70 font-mono">
                      +{customPhoneNumbers.length} added
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Add specific recipient numbers to target directly (separate multiple with commas or spaces).
                </p>
              </div>

              {customPhoneNumbers.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearCustomPhoneNumbers}
                  className="text-xs text-slate-500 hover:text-rose-600 font-semibold cursor-pointer transition-colors"
                >
                  Clear All ({customPhoneNumbers.length})
                </button>
              )}
            </div>

            {/* Added Phone Numbers Chips */}
            {customPhoneNumbers.length > 0 && (
              <div className="p-3 rounded-lg border border-slate-200 bg-slate-50/60 max-h-36 overflow-y-auto flex flex-wrap gap-2">
                {customPhoneNumbers.map((phone) => (
                  <span
                    key={phone}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-slate-200 bg-white text-slate-800 text-xs font-medium shadow-2xs group"
                  >
                    <PhoneIcon className="w-3 h-3 text-slate-400 group-hover:text-emerald-600 transition-colors" />
                    <span className="font-mono text-xs">{phone}</span>
                    <button
                      type="button"
                      onClick={() => handleRemovePhoneNumber(phone)}
                      className="text-slate-400 hover:text-rose-500 cursor-pointer transition-colors ml-0.5"
                      title="Remove number"
                    >
                      <XMarkIcon className="w-3.5 h-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            {/* Input & Add Button */}
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="Enter phone number (e.g. +919876543210 or 9876543210) and press Enter"
                  value={newPhoneNumber}
                  onChange={(e) => {
                    setNewPhoneNumber(e.target.value);
                    if (phoneInputError) setPhoneInputError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddPhoneNumber(e);
                    }
                  }}
                  className="flex-1 px-4 py-2.5 rounded-lg border border-slate-200 bg-slate-50/70 text-sm text-emerald-950 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/10 transition-all font-mono"
                />
                <button
                  type="button"
                  onClick={handleAddPhoneNumber}
                  className="px-4 py-2.5 rounded-lg border border-slate-300 bg-white hover:bg-emerald-50 hover:border-emerald-300 hover:text-emerald-800 text-slate-800 text-sm font-semibold cursor-pointer transition-colors shadow-2xs whitespace-nowrap"
                >
                  + Add Number
                </button>
              </div>
              {phoneInputError && (
                <p className="text-xs text-rose-600 font-medium px-1">
                  {phoneInputError}
                </p>
              )}
            </div>
          </div>

          {/* Field 8: Opt Out Keywords */}
          <div className="space-y-2.5 pt-2 border-t border-slate-100">
            <div className="flex justify-between items-start">
              <div>
                <div className="flex items-center gap-2">
                  <NoSymbolIcon className="w-4 h-4 text-slate-400" />
                  <label className="text-sm font-semibold text-slate-800">
                    Opt Out Keywords
                  </label>
                  <span className="px-2 py-0.5 rounded-md text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                    {optOutKeywords.length} active
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Subscribers replying with these keywords will be opted out automatically.
                </p>
              </div>

              <button
                type="button"
                onClick={handleResetKeywords}
                className="text-xs text-slate-600 hover:text-emerald-700 font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowPathIcon className="w-3.5 h-3.5" />
                <span>Reset Defaults</span>
              </button>
            </div>

            {/* Keyword Chips Box */}
            <div className="p-3 rounded-lg border border-slate-200 bg-slate-50/50 min-h-[50px] flex flex-wrap gap-2">
              {optOutKeywords.map((kw) => (
                <span
                  key={kw}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-slate-200 bg-white text-slate-700 text-xs font-medium"
                >
                  <span className="font-mono text-xs">{kw}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveKeyword(kw)}
                    className="text-slate-400 hover:text-rose-500 cursor-pointer"
                  >
                    <XMarkIcon className="w-3.5 h-3.5" />
                  </button>
                </span>
              ))}
            </div>

            {/* Keyword Input & Add Button */}
            <div className="flex items-center gap-2">
              <input
                type="text"
                placeholder="Type keyword (e.g. CANCEL) and press Enter"
                value={newKeyword}
                onChange={(e) => setNewKeyword(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleAddKeyword(e);
                }}
                className="flex-1 px-4 py-2.5 rounded-lg border border-slate-200 bg-slate-50/70 text-sm text-emerald-950 focus:bg-white focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/10 transition-all font-normal"
              />
              <button
                type="button"
                onClick={() => handleAddKeyword()}
                className="px-4 py-2.5 rounded-lg border border-slate-300 bg-white hover:bg-emerald-50 hover:border-emerald-300 hover:text-emerald-800 text-slate-800 text-sm font-semibold cursor-pointer transition-colors shadow-2xs"
              >
                + Add Keyword
              </button>
            </div>
          </div>

          {/* Bottom Action Button */}
          <div className="flex justify-end pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => {
                if (!name.trim()) {
                  setError("Campaign name is required.");
                  return;
                }
                setError(null);
                setActiveStep(2);
              }}
              className="px-6 py-2.5 rounded-lg bg-[#075e54] hover:bg-[#064e46] text-white text-sm font-semibold transition-all flex items-center gap-2 cursor-pointer shadow-xs"
            >
              <span>Next: Select Template</span>
              <ChevronRightIcon className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* STEP 2: TEMPLATE SELECTION (META TEMPLATES ONLY) */}
      {/* ========================================================= */}
      {activeStep === 2 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT COLUMN: SELECT MESSAGE TEMPLATE */}
          <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200/90 p-6 sm:p-7 shadow-xs space-y-5">
            <div className="flex items-start justify-between pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-lg font-bold text-emerald-950 flex items-center gap-2 tracking-tight">
                  <DocumentTextIcon className="w-5 h-5 text-emerald-600" />
                  <span>Select WhatsApp Template</span>
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed mt-0.5">
                  Choose an approved WhatsApp template for your broadcast message.
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-md text-xs font-semibold border border-slate-200 bg-slate-50 text-slate-700">
                {filteredTemplates.length} Available
              </span>
            </div>

            {/* Meta Marketing Messages API Migration & Ad-Sync Advisory */}
            <div
              data-testid="marketing-messages-advisory-banner"
              className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200/80 text-xs text-emerald-950 flex items-start gap-2.5"
            >
              <span className="flex h-5 w-5 rounded-full bg-emerald-200 text-emerald-800 items-center justify-center shrink-0 font-bold text-[11px]">
                ℹ
              </span>
              <div className="space-y-0.5">
                <p className="font-semibold text-emerald-900">
                  Meta Marketing Messages API Routing Active
                </p>
                <p className="text-emerald-800/90 text-[11px] leading-relaxed">
                  Marketing templates dispatch via Meta&apos;s dedicated Marketing Messages API for enhanced delivery and pacing. <em>Note:</em> Newly created or updated templates in Meta Manager require up to 10 minutes for ad-sync propagation.
                </p>
              </div>
            </div>

            {/* Search row with filter */}
            <div className="flex gap-2">
              <div className="relative flex-1">
                <input
                  type="text"
                  placeholder="Search templates by name, body, or category..."
                  value={templateSearch}
                  onChange={(e) => setTemplateSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-slate-200 bg-slate-50/70 text-sm text-emerald-950 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/10 transition-all font-normal"
                />
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
                  <MagnifyingGlassIcon className="w-4 h-4" />
                </span>
              </div>
              <div className="relative">
                <select
                  value={templateFilter}
                  onChange={(e) => setTemplateFilter(e.target.value)}
                  className="px-3 py-2.5 pr-8 rounded-lg border border-slate-200 bg-slate-50/70 text-sm font-medium text-slate-800 appearance-none cursor-pointer focus:bg-white focus:outline-none focus:border-emerald-600 transition-all capitalize"
                >
                  <option value="all">All Categories</option>
                  <option value="marketing">Marketing</option>
                  <option value="utility">Utility</option>
                  <option value="authentication">Authentication</option>
                </select>
                <span className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                  <ChevronDownIcon className="w-4 h-4" />
                </span>
              </div>
            </div>

            {/* Template Cards List or Empty State */}
            {filteredTemplates.length === 0 ? (
              <div className="p-8 rounded-lg border border-dashed border-slate-200 text-center space-y-3 bg-slate-50/50">
                <DocumentTextIcon className="w-8 h-8 text-slate-400 mx-auto" />
                <div>
                  <h4 className="text-sm font-bold text-slate-800">
                    No WhatsApp Templates Found
                  </h4>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto mt-0.5">
                    There are no verified templates matching your search criteria.
                  </p>
                </div>
                <Link
                  href="/templates"
                  className="inline-block px-4 py-2 rounded-lg bg-[#075e54] hover:bg-[#064e46] text-white text-xs font-semibold shadow-xs cursor-pointer transition-colors"
                >
                  Manage Templates
                </Link>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[480px] overflow-y-auto pr-1">
                {filteredTemplates.map((t) => {
                  const isSelected = selectedTemplateId === t.id;
                  const isApproved = t.status?.toUpperCase() === "APPROVED";
                  return (
                    <div
                      key={t.id}
                      onClick={() => handleSelectTemplate(t)}
                      className={`p-3.5 rounded-lg border transition-all cursor-pointer ${
                        isSelected
                          ? "border-[#075e54] bg-emerald-50/40 ring-1 ring-[#075e54] shadow-xs"
                          : "border-slate-200/90 hover:border-slate-300 bg-white"
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <div className="flex items-center gap-2.5">
                          <div
                            className={`w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-black transition-colors ${
                              isSelected
                                ? "bg-[#075e54] text-white"
                                : "border border-slate-300 bg-white"
                            }`}
                          >
                            {isSelected && <CheckIcon className="w-3 h-3" />}
                          </div>
                          <span className="text-sm font-semibold text-emerald-950">
                            {t.name}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded text-xs font-semibold bg-slate-100 text-slate-600 uppercase font-mono">
                            {t.category}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded text-xs font-semibold uppercase font-mono ${
                              isApproved
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                : t.status?.toUpperCase() === "PENDING"
                                ? "bg-amber-50 text-amber-700 border border-amber-200"
                                : "bg-rose-50 text-rose-700 border border-rose-200"
                            }`}
                          >
                            {t.status}
                          </span>
                        </div>
                      </div>

                      <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed pl-6">
                        {t.body}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Bottom Actions */}
            <div className="flex justify-between items-center pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setActiveStep(1)}
                className="px-4 py-2.5 rounded-lg border border-slate-200 bg-white hover:bg-emerald-50 hover:border-emerald-300 hover:text-emerald-800 text-sm font-semibold text-slate-700 cursor-pointer flex items-center gap-1.5 transition-colors"
              >
                <ChevronLeftIcon className="w-4 h-4" />
                <span>Back</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveStep(3)}
                className="px-6 py-2.5 rounded-lg bg-[#075e54] hover:bg-[#064e46] text-white text-sm font-semibold transition-all shadow-xs cursor-pointer flex items-center gap-2"
              >
                <span>Next: Select Flows</span>
                <ChevronRightIcon className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* RIGHT COLUMN: TEMPLATE LIVE PREVIEW & CONFIGURATION BANNER */}
          <div className="lg:col-span-5 space-y-4 lg:sticky lg:top-6">
            {/* Header with Category tag */}
            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-2 text-sm font-semibold text-emerald-950">
                <SparklesIcon className="w-4 h-4 text-emerald-600" />
                <span>Template Preview</span>
              </div>
              <span className="px-2 py-0.5 rounded-md text-xs font-semibold bg-slate-100 text-slate-700 uppercase font-mono">
                {currentTemplate?.category || "MARKETING"}
              </span>
            </div>

            {/* Header Image Selection Card */}
            {headerType === "image" && (
              <div className="p-4 rounded-lg border border-slate-200/90 bg-white shadow-xs space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <PhotoIcon className="w-4 h-4 text-emerald-600" />
                    <span className="text-sm font-semibold text-emerald-950">
                      Header Image
                    </span>
                  </div>
                  <span className="px-2 py-0.5 rounded text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 font-mono">
                    IMAGE HEADER
                  </span>
                </div>

                {/* Selected Image Preview & Direct Upload Bar */}
                <div className="p-2.5 rounded-lg border border-slate-200 bg-slate-50/80 flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-12 h-12 rounded-lg overflow-hidden bg-emerald-50 border border-emerald-200/80 shrink-0 flex items-center justify-center">
                      {headerMediaUrl ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={headerMediaUrl}
                          alt="Selected media"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-emerald-600">
                          <PhotoIcon className="w-5 h-5" />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0">
                      <span
                        className="text-sm font-semibold text-slate-800 block truncate"
                        title={headerFilename || "Selected image"}
                      >
                        {headerFilename || (headerMediaUrl ? "Image Selected" : "No Image Uploaded")}
                      </span>
                      <span className="text-xs text-emerald-600 font-semibold flex items-center gap-1">
                        <CheckIcon className="w-3.5 h-3.5" />
                        <span>Ready for Broadcast</span>
                      </span>
                    </div>
                  </div>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleUploadFile}
                  />

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploadingMedia}
                    className="px-3 py-1.5 rounded-lg border border-emerald-600 bg-emerald-50 hover:bg-emerald-100 text-xs font-semibold text-emerald-700 flex items-center gap-1.5 cursor-pointer shadow-2xs shrink-0 transition"
                  >
                    <svg className="w-3.5 h-3.5 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                    </svg>
                    <span>{isUploadingMedia ? "Uploading..." : "Upload Image"}</span>
                  </button>
                </div>
                {uploadError && (
                  <p className="text-xs text-rose-600 font-medium">{uploadError}</p>
                )}
              </div>
            )}

            {/* Dynamic Variables & Media Configuration Card */}
            <div className="p-4 rounded-lg border border-slate-200/90 bg-white shadow-xs flex items-center justify-between gap-3">
              <div className="space-y-0.5 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-emerald-950 truncate">
                    Variables & Settings
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-md text-xs font-semibold uppercase font-mono ${
                      detectedVariables.length > 0
                        ? "bg-amber-50 text-amber-800 border border-amber-200"
                        : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                    }`}
                  >
                    {detectedVariables.length > 0 ? "Config Needed" : "Ready"}
                  </span>
                </div>
                <p className="text-xs text-slate-500 truncate">
                  {detectedVariables.length > 0
                    ? `${detectedVariables.length} variable placeholder(s) to map.`
                    : "No variable mapping required."}
                </p>
              </div>

              {/* Configure Button */}
              <button
                type="button"
                onClick={() => setIsConfigModalOpen(true)}
                className="px-3.5 py-2 rounded-lg bg-[#075e54] hover:bg-[#064e46] text-white text-xs font-semibold transition-all shadow-xs flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <AdjustmentsSlidersIcon className="w-3.5 h-3.5" />
                <span>Configure</span>
              </button>
            </div>

            {/* Smartphone Live Preview */}
            <PhoneMockupFrame
              businessName="ChatSync Broadcast"
              businessSubtitle="Verified Business Account"
              isVerified={true}
              theme="light"
              maxWidth="max-w-[340px]"
            >
              {/* Message Bubble */}
              <div className="bg-white text-slate-800 p-3.5 rounded-xl rounded-tl-xs border border-slate-200/90 shadow-[0_1px_1px_rgba(0,0,0,0.06)] space-y-2.5 max-w-[95%]">
                {headerType === "image" && (
                  <div className="aspect-video w-full rounded-lg overflow-hidden bg-emerald-50/70 border border-emerald-100/80 flex items-center justify-center">
                    {headerMediaUrl ? (
                      <img
                        src={headerMediaUrl}
                        alt="Header"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="flex flex-col items-center justify-center text-emerald-700 text-xs">
                        <PhotoIcon className="w-5 h-5 mb-1 text-emerald-600" />
                        <span className="font-semibold text-[11px]">SAMPLE IMAGE</span>
                      </div>
                    )}
                  </div>
                )}

                {headerType === "text" && renderedHeader && (
                  <div className="font-bold border-b border-slate-100 pb-1 text-xs text-emerald-950">
                    {renderedHeader}
                  </div>
                )}

                <p className="text-xs whitespace-pre-wrap leading-relaxed text-slate-700">
                  {renderedBody ||
                    "Select a verified template to preview message content..."}
                </p>

                {templateFooter && (
                  <p className="text-xs text-slate-400 italic border-t border-slate-100 pt-1">
                    {templateFooter}
                  </p>
                )}

                <div className="flex items-center justify-end gap-1 text-xs text-slate-400 pt-0.5 font-medium">
                  <span>10:45 AM</span>
                  <span className="text-emerald-600">✓✓</span>
                </div>
              </div>

              {/* Interactive buttons */}
              {templateButtons.length > 0 && (
                <div className="pt-1 space-y-1.5 w-[95%]">
                  {templateButtons.map((btn, i) => (
                    <div
                      key={i}
                      className="w-full py-2 rounded-lg bg-white text-[#075e54] text-xs font-semibold text-center border border-slate-200 shadow-2xs cursor-pointer hover:bg-emerald-50/70 transition-colors"
                    >
                      {btn}
                    </div>
                  ))}
                </div>
              )}
            </PhoneMockupFrame>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* CONFIGURE TEMPLATE VARIABLES & MEDIA MODAL */}
      {/* ========================================================= */}
      {isConfigModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="relative w-full max-w-5xl bg-white rounded-xl border border-gray-200 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
            {/* Modal Header */}
            <div className="p-6 pb-4 border-b border-gray-100 flex justify-between items-start">
              <div>
                <h2 className="text-lg font-bold text-emerald-950 flex items-center gap-2 tracking-tight">
                  <AdjustmentsSlidersIcon className="w-5 h-5 text-emerald-600" />
                  <span>Configure Template Variables & Media</span>
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed mt-0.5">
                  Template:{" "}
                  <span className="font-semibold text-slate-800">
                    {currentTemplate?.name || "Template"}
                  </span>{" "}
                  ({currentTemplate?.category || "MARKETING"}). Every
                  placeholder must be configured before launching.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsConfigModalOpen(false)}
                className="w-8 h-8 rounded-full border border-gray-200 hover:bg-emerald-50 hover:border-emerald-200 hover:text-emerald-800 flex items-center justify-center text-gray-400 text-sm cursor-pointer transition-colors"
              >
                <XMarkIcon className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left Column: Media Asset & Body Variables */}
              <div className="lg:col-span-7 space-y-5">
                {/* 1. Header IMAGE Asset */}
                <div className="p-4 rounded-lg border border-gray-200 bg-white space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-sm font-semibold text-slate-800 flex items-center gap-1.5">
                      <PhotoIcon className="w-4 h-4 text-emerald-600" />
                      <span>Header IMAGE Asset</span>
                    </span>
                    <span className="px-2 py-0.5 rounded text-xs font-semibold bg-emerald-50 text-emerald-700 uppercase font-mono border border-emerald-200">
                      UPLOAD IMAGE
                    </span>
                  </div>

                  <div className="p-3 rounded-lg border border-gray-200 bg-gray-50/50 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-lg overflow-hidden bg-emerald-50 border border-emerald-200/80 shrink-0 flex items-center justify-center">
                        {headerMediaUrl ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={headerMediaUrl}
                            alt="Header asset"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-emerald-600 text-xs">
                            <PhotoIcon className="w-5 h-5 text-emerald-600" />
                          </div>
                        )}
                      </div>
                      <div>
                        <span className="text-sm font-semibold text-emerald-950 block truncate max-w-[200px]" title={headerFilename || "Selected image"}>
                          {headerFilename || (headerMediaUrl ? "Image Selected" : "No Image Uploaded")}
                        </span>
                        <span className="text-xs text-emerald-600 font-medium flex items-center gap-1">
                          <CheckIcon className="w-3.5 h-3.5" />
                          <span>Direct Image Upload</span>
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isUploadingMedia}
                      className="px-3.5 py-2 rounded-lg border border-emerald-600 bg-emerald-50 hover:bg-emerald-100 text-xs font-semibold text-emerald-700 flex items-center gap-1.5 cursor-pointer shadow-2xs"
                    >
                      <svg className="w-3.5 h-3.5 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                      </svg>
                      <span>{isUploadingMedia ? "Uploading..." : "Upload Image"}</span>
                    </button>
                  </div>
                </div>

                {/* 2. Body Variables Box */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-slate-800 flex items-center gap-1.5">
                      <ChatBubbleIcon className="w-4 h-4 text-emerald-600" />
                      <span>
                        Body Variables ({detectedVariables.length} Required)
                      </span>
                    </span>
                    <span className="text-xs text-slate-500 font-medium">
                      Click tags to map contact attributes
                    </span>
                  </div>

                  {detectedVariables.length > 0 ? (
                    <div className="space-y-3">
                      {detectedVariables.map((varKey) => (
                        <div
                          key={varKey}
                          className="p-4 rounded-lg border border-gray-200 bg-white space-y-2.5"
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-semibold text-emerald-950 font-mono">
                                Placeholder {`{{${varKey}}}`}
                              </span>
                              <span className="px-2 py-0.5 rounded text-xs font-semibold bg-gray-100 text-slate-700 border border-gray-200">
                                Required
                              </span>
                            </div>

                            {/* Quick Tag Pills with Proper Vector Icons */}
                            <div className="flex items-center gap-1.5 text-xs">
                              <button
                                type="button"
                                onClick={() =>
                                  handleAttributeTagClick(varKey, "name")
                                }
                                className="px-2.5 py-1 rounded-md border border-gray-200 bg-white hover:bg-gray-50 text-slate-700 font-medium flex items-center gap-1 cursor-pointer"
                              >
                                <UserIcon className="w-3.5 h-3.5 text-slate-500" />
                                <span>Name</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleAttributeTagClick(varKey, "phone")
                                }
                                className="px-2.5 py-1 rounded-md border border-gray-200 bg-white hover:bg-gray-50 text-slate-700 font-medium flex items-center gap-1 cursor-pointer"
                              >
                                <PhoneIcon className="w-3.5 h-3.5 text-slate-500" />
                                <span>Phone</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleAttributeTagClick(varKey, "category")
                                }
                                className="px-2.5 py-1 rounded-md border border-gray-200 bg-white hover:bg-gray-50 text-slate-700 font-medium flex items-center gap-1 cursor-pointer"
                              >
                                <TagIcon className="w-3.5 h-3.5 text-slate-500" />
                                <span>Category</span>
                              </button>
                            </div>
                          </div>

                          <input
                            type="text"
                            value={variableMappings[varKey]?.sampleValue || ""}
                            onChange={(e) =>
                              handleVariableSampleChange(varKey, e.target.value)
                            }
                            placeholder="Name"
                            className="w-full px-4 py-2.5 rounded-lg border border-gray-200 bg-gray-50/60 text-sm text-emerald-950 focus:bg-white focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/10 font-normal"
                          />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="p-4 rounded-lg border border-gray-200 bg-gray-50 text-sm text-gray-400 text-center">
                      No variable placeholders detected in this template.
                    </div>
                  )}
                </div>
              </div>

              {/* Right Column: Live WhatsApp Message Preview */}
              <div className="lg:col-span-5 space-y-3">
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-1.5 text-sm font-semibold text-emerald-950">
                    <SparklesIcon className="w-4 h-4 text-emerald-600" />
                    <span>Live WhatsApp Message Preview</span>
                  </div>
                  <span className="text-xs text-slate-500 font-medium">
                    Updates in Realtime
                  </span>
                </div>

                <PhoneMockupFrame
                  businessName="ChatSync Broadcast"
                  businessSubtitle="Verified Business Account"
                  isVerified={true}
                  theme="light"
                  maxWidth="max-w-[340px]"
                >
                  {/* Chat Bubble with Green Highlighted Variable */}
                  <div className="bg-white text-slate-800 p-3.5 rounded-xl rounded-tl-xs border border-slate-200/90 shadow-[0_1px_1px_rgba(0,0,0,0.06)] space-y-2.5 max-w-[95%]">
                    {headerMediaUrl && (
                      <div className="aspect-video w-full rounded-lg overflow-hidden bg-emerald-50/70 border border-emerald-100/80">
                        <img
                          src={headerMediaUrl}
                          alt="Header asset"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}

                    <p className="text-xs whitespace-pre-wrap leading-relaxed text-slate-700">
                      {renderedBody.includes("Name") ? (
                        <>
                          Hello{" "}
                          <span className="bg-emerald-50 text-emerald-700 border border-emerald-200/80 px-1.5 py-0.5 rounded font-semibold text-xs">
                            {variableMappings["1"]?.sampleValue || "Name"}
                          </span>{" "}
                          {renderedBody.replace(/^Hello\s*Name\s*/i, "")}
                        </>
                      ) : (
                        renderedBody
                      )}
                    </p>

                    <div className="flex items-center justify-end gap-1 text-xs text-slate-400 pt-0.5 font-medium">
                      <span>10:45 AM</span>
                      <span className="text-emerald-600">✓✓</span>
                    </div>
                  </div>

                  {templateButtons.length > 0 && (
                    <div className="pt-1.5 space-y-1.5 w-[95%]">
                      {templateButtons.map((btn, i) => (
                        <div
                          key={i}
                          className="w-full py-2 rounded-lg bg-white text-[#075e54] text-xs font-semibold text-center border border-slate-200 shadow-2xs cursor-pointer hover:bg-emerald-50/70 transition-colors"
                        >
                          {btn}
                        </div>
                      ))}
                    </div>
                  )}
                </PhoneMockupFrame>

                <div className="flex justify-between items-center text-xs text-slate-500 px-1 pt-1 font-medium">
                  <span>Template Message Output</span>
                  <span className="uppercase font-semibold text-emerald-600">
                    {currentTemplate?.category || "MARKETING"}
                  </span>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 px-6 border-t border-gray-100 bg-gray-50/50 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setIsConfigModalOpen(false)}
                className="px-4 py-2.5 rounded-lg border border-gray-200 bg-white hover:bg-emerald-50 hover:border-emerald-200 hover:text-emerald-800 text-sm font-semibold text-gray-700 cursor-pointer transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => setIsConfigModalOpen(false)}
                className="px-5 py-2.5 rounded-lg bg-[#075e54] hover:bg-[#064e46] text-white text-sm font-bold shadow-md shadow-emerald-900/10 flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <CheckIcon className="w-4 h-4 text-white" />
                <span>Apply & Save Configuration</span>
              </button>
            </div>
          </div>
        </div>
      )}



      {/* ========================================================= */}
      {/* STEP 3: AUTOMATION FLOWS */}
      {/* ========================================================= */}
      {activeStep === 3 && (
        <div className="bg-white rounded-xl border border-slate-200/90 p-6 sm:p-8 shadow-xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-lg font-bold text-emerald-950 flex items-center gap-2 tracking-tight">
                <BoltIcon className="w-5 h-5 text-purple-600" />
                <span>Connect Automation Flow</span>
                <span className="text-xs font-normal text-slate-400 font-sans">
                  (Optional)
                </span>
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed mt-0.5">
                Attach an automated chatbot flow to trigger when recipients respond.
              </p>
            </div>
            <div className="relative">
              <input
                type="text"
                placeholder="Search flows..."
                value={flowSearch}
                onChange={(e) => setFlowSearch(e.target.value)}
                className="pl-8 pr-3.5 py-2.5 rounded-lg border border-slate-200 text-sm w-full sm:w-64 bg-slate-50/70 text-emerald-950 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/10 font-normal"
              />
              <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400">
                <MagnifyingGlassIcon className="w-4 h-4" />
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {/* Direct Message (No Flow) */}
            <div
              onClick={() => setSelectedFlowId(null)}
              className={`p-4 rounded-lg border cursor-pointer flex flex-col justify-between transition-all ${
                selectedFlowId === null
                  ? "bg-[#075e54] text-white border-[#075e54] shadow-xs"
                  : "bg-white hover:bg-slate-50 text-slate-800 border-slate-200/90"
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-sm font-semibold block">
                    No Flow (Direct Message)
                  </span>
                  {selectedFlowId === null && (
                    <span className="w-4 h-4 rounded-full bg-white/20 text-white flex items-center justify-center text-[9px] font-black">
                      <CheckIcon className="w-3 h-3" />
                    </span>
                  )}
                </div>
                <p
                  className={`text-xs leading-relaxed ${
                    selectedFlowId === null ? "text-emerald-100" : "text-slate-600"
                  }`}
                >
                  Standard one-way broadcast without automated chatbot response sequence.
                </p>
              </div>
              <span
                className={`text-xs font-mono mt-3 ${
                  selectedFlowId === null ? "text-emerald-200" : "text-slate-400"
                }`}
              >
                One-way Broadcast
              </span>
            </div>

            {filteredFlows.map((flow) => {
              const isSelected = selectedFlowId === flow.id;
              return (
                <div
                  key={flow.id}
                  onClick={() => setSelectedFlowId(flow.id)}
                  className={`p-4 rounded-lg border cursor-pointer flex flex-col justify-between transition-all ${
                    isSelected
                      ? "bg-[#075e54] text-white border-[#075e54] shadow-xs"
                      : "bg-white hover:bg-slate-50 border-slate-200/90 text-slate-800"
                  }`}
                >
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <span className="text-sm font-semibold truncate">
                        {flow.name}
                      </span>
                      <span
                        className={`text-xs px-2 py-0.5 rounded-md uppercase font-mono font-semibold ${
                          isSelected
                            ? "bg-white/20 text-white"
                            : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {flow.status}
                      </span>
                    </div>
                    <p
                      className={`text-xs line-clamp-2 leading-relaxed ${
                        isSelected ? "text-emerald-100" : "text-slate-600"
                      }`}
                    >
                      {flow.description || "Automated multi-node chatbot sequence."}
                    </p>
                  </div>
                  <div className="flex items-center justify-between mt-3 pt-2 border-t border-slate-100/10">
                    <span
                      className={`text-xs font-mono ${
                        isSelected ? "text-emerald-200" : "text-slate-400"
                      }`}
                    >
                      {flow.nodeCount} Nodes
                    </span>
                    {isSelected && (
                      <span className="text-xs font-semibold text-emerald-200 flex items-center gap-1">
                        <CheckIcon className="w-3.5 h-3.5" />
                        <span>Attached</span>
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex justify-between items-center pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setActiveStep(2)}
              className="px-4 py-2.5 rounded-lg border border-slate-200 bg-white hover:bg-emerald-50 hover:border-emerald-300 hover:text-emerald-800 text-sm font-semibold text-slate-700 flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <ChevronLeftIcon className="w-4 h-4" />
              <span>Back to Template</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveStep(4)}
              className="px-6 py-2.5 rounded-lg bg-[#075e54] hover:bg-[#064e46] text-white text-sm font-semibold transition-all shadow-xs flex items-center gap-2 cursor-pointer"
            >
              <span>Next: Review & Launch</span>
              <ChevronRightIcon className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* STEP 4: CONFIRMATION & LAUNCH */}
      {/* ========================================================= */}
      {activeStep === 4 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT COLUMN: CONFIRMATION DETAILS */}
          <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200/90 p-6 sm:p-7 shadow-xs space-y-5">
            {/* Header */}
            <div className="flex items-start justify-between pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-lg font-bold text-emerald-950 flex items-center gap-2 tracking-tight">
                  <RocketIcon className="w-5 h-5 text-emerald-600" />
                  <span>Review & Launch</span>
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed mt-0.5">
                  Confirm recipient audience, template parameters, and dispatch options.
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-md text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 font-mono uppercase tracking-wide">
                Ready to Launch
              </span>
            </div>

            {/* Section 1: Target Audience Reach Box */}
            <div className="p-4 rounded-lg border border-slate-200/90 bg-slate-50/50 flex items-center justify-between">
              <div className="space-y-0.5">
                <div className="flex items-center gap-1.5 text-sm font-semibold text-emerald-950">
                  <UsersIcon className="w-4 h-4 text-slate-700" />
                  <span>Target Audience Reach</span>
                </div>
                <p className="text-xs text-slate-600">
                  {customPhoneNumbers.length > 0
                    ? `Filtered criteria + ${customPhoneNumbers.length} direct recipient number${customPhoneNumbers.length > 1 ? "s" : ""}.`
                    : "Contacts filtered by category, gender, and age criteria."}
                </p>
              </div>
              <div className="text-right">
                <span className="text-2xl font-black text-emerald-950 font-mono leading-none">
                  {matchedContactsCount.toLocaleString()}
                </span>
                <span className="text-xs text-slate-500 block mt-0.5 font-medium">
                  Recipients Targeted
                </span>
              </div>
            </div>

            {/* Section 2: Target Contacts Preview (First 10 Records) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-emerald-950">
                  Recipient Sample Preview
                </span>
                <span className="text-xs text-slate-500 font-mono font-medium">
                  Showing {previewContacts.length} of {matchedContactsCount}
                </span>
              </div>

              <div className="rounded-lg border border-slate-200/90 overflow-hidden bg-white shadow-2xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-600">
                        <th className="py-2.5 px-3">Name</th>
                        <th className="py-2.5 px-3">Phone</th>
                        <th className="py-2.5 px-3">Category</th>
                        <th className="py-2.5 px-3">Age</th>
                        <th className="py-2.5 px-3">Gender</th>
                        <th className="py-2.5 px-3">Location</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs text-slate-800">
                      {previewContacts.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-8 text-center text-slate-500">
                            <div className="flex flex-col items-center justify-center gap-1.5">
                              <UsersIcon className="w-6 h-6 text-slate-400" />
                              <span className="font-semibold text-slate-700 text-sm">
                                No matching contacts found
                              </span>
                              <span className="text-xs text-slate-500 max-w-sm">
                                No contacts in your database match the selected demographic filters. Import contacts or adjust filters to target recipients.
                              </span>
                            </div>
                          </td>
                        </tr>
                      ) : (
                        previewContacts.map((c, i) => (
                        <tr
                          key={c.id || i}
                          className="hover:bg-slate-50/50 transition-colors"
                        >
                          <td className="py-2.5 px-3 font-semibold text-emerald-950 truncate max-w-[130px]">
                            {c.name || "Subscriber"}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-slate-600">
                            {c.phoneNumber}
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="px-2 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-slate-700">
                              {c.category || "General"}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-slate-600 font-mono">
                            {(c as Record<string, unknown>).age
                              ? String((c as Record<string, unknown>).age)
                              : "—"}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600 capitalize">
                            {c.gender || "All"}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600">
                            {String(
                              (c as Record<string, unknown>).location ||
                                (c as Record<string, unknown>).city ||
                                "—",
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Section 3: General Parameters & Attached Flows (2-Column Grid) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
              {/* General Parameters */}
              <div className="p-4 rounded-lg border border-slate-200/90 bg-white space-y-2.5">
                <h4 className="text-sm font-semibold text-emerald-950">
                  Broadcast Parameters
                </h4>
                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between items-center">
                    <span className="text-slate-500">Campaign Name:</span>
                    <span className="font-semibold text-emerald-950 truncate max-w-[150px]">
                      {name}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-slate-400">Daily Message Limit:</span>
                    <span className="font-semibold text-emerald-950 font-mono">
                      {formatMessagingTier(credential?.messageLimitByMeta).display} ({formatMessagingTier(credential?.messageLimitByMeta).badge})
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-slate-500">Schedule Date:</span>
                    <span className="font-semibold text-emerald-950 font-mono">
                      {scheduledDate || "Immediate"}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-slate-500">Gender Filter:</span>
                    <span className="font-semibold text-emerald-950 capitalize">
                      {gender === "all" ? "All Genders" : gender}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-slate-500">Age Range:</span>
                    <span className="font-semibold text-emerald-950 font-mono">
                      {ageMin} - {ageMax} yrs
                    </span>
                  </div>
                  {customPhoneNumbers.length > 0 && (
                    <div className="flex justify-between items-center">
                      <span className="text-slate-500">Direct Numbers:</span>
                      <span className="font-semibold text-emerald-700 font-mono">
                        +{customPhoneNumbers.length} added
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Attached Flows */}
              <div className="p-4 rounded-lg border border-slate-200/90 bg-white space-y-2.5">
                <h4 className="text-sm font-semibold text-emerald-950">
                  Automation Response Flow
                </h4>
                <div className="space-y-2 text-xs">
                  {selectedFlow ? (
                    <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200/80">
                      <span className="font-semibold text-emerald-950 truncate">
                        {selectedFlow.name}
                      </span>
                      <span className="text-xs text-slate-500 font-mono">
                        {selectedFlow.nodeCount} nodes
                      </span>
                    </div>
                  ) : (
                    <div className="p-3 text-center text-slate-400 text-xs rounded-lg bg-slate-50 border border-slate-200/60">
                      No flow attached (Direct Broadcast)
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Section 4: Opt Out Keywords */}
            <div className="p-4 rounded-lg border border-slate-200/90 bg-white space-y-2">
              <div className="flex items-center gap-1.5 text-sm font-semibold text-emerald-950">
                <NoSymbolIcon className="w-4 h-4 text-slate-400" />
                <span>Opt-out Trigger Keywords ({optOutKeywords.length})</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {optOutKeywords.map((kw) => (
                  <span
                    key={kw}
                    className="px-2.5 py-1 rounded-md border border-slate-200 bg-slate-50 text-slate-700 text-xs font-mono font-medium"
                  >
                    {kw}
                  </span>
                ))}
              </div>
            </div>

            {/* Section 5: Bottom Actions */}
            <div className="flex justify-between items-center pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setActiveStep(3)}
                className="px-4 py-2.5 rounded-lg border border-slate-200 bg-white hover:bg-emerald-50 hover:border-emerald-300 hover:text-emerald-800 text-sm font-semibold text-slate-700 flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <ChevronLeftIcon className="w-4 h-4" />
                <span>Back</span>
              </button>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => handleFinalSubmit("schedule_later")}
                  disabled={isPending}
                  className="px-4 py-2.5 rounded-lg border border-slate-200 bg-white hover:bg-emerald-50 hover:border-emerald-300 hover:text-emerald-800 text-slate-800 text-sm font-semibold shadow-xs flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <ClockIcon className="w-4 h-4 text-slate-500" />
                  <span>Schedule Later</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleFinalSubmit("launch_now")}
                  disabled={isPending}
                  className="px-6 py-2.5 rounded-lg bg-[#075e54] hover:bg-[#064e46] text-white text-sm font-semibold transition-all shadow-xs flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <RocketIcon className="w-4 h-4 text-emerald-200" />
                  <span>Launch Campaign</span>
                </button>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: WHATSAPP LIVE PREVIEW */}
          <div className="lg:col-span-5 space-y-4 lg:sticky lg:top-6">
            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-2 text-sm font-semibold text-emerald-950">
                <SparklesIcon className="w-4 h-4 text-emerald-600" />
                <span>Message Preview</span>
              </div>
              <span className="px-2 py-0.5 rounded-md text-xs font-semibold bg-slate-100 text-slate-700 uppercase font-mono">
                {currentTemplate?.category || "MARKETING"}
              </span>
            </div>

            {/* Smartphone Mockup */}
            <PhoneMockupFrame
              businessName="ChatSync Broadcast"
              businessSubtitle="Verified Business Account"
              isVerified={true}
              theme="light"
              maxWidth="max-w-[340px]"
            >
              {/* Message Bubble */}
              <div className="bg-white text-slate-800 p-3.5 rounded-xl rounded-tl-xs border border-slate-200/90 shadow-[0_1px_1px_rgba(0,0,0,0.06)] space-y-2.5 max-w-[95%]">
                {headerType === "image" && (
                  <div className="aspect-video w-full rounded-lg overflow-hidden bg-emerald-50/70 border border-emerald-100/80 flex items-center justify-center">
                    {headerMediaUrl ? (
                      <img
                        src={headerMediaUrl}
                        alt="Header"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="flex flex-col items-center justify-center text-emerald-700 text-xs">
                        <PhotoIcon className="w-5 h-5 mb-1 text-emerald-600" />
                        <span className="font-semibold text-[11px]">SAMPLE IMAGE</span>
                      </div>
                    )}
                  </div>
                )}

                {headerType === "text" && renderedHeader && (
                  <div className="font-bold border-b border-slate-100 pb-1 text-xs text-emerald-950">
                    {renderedHeader}
                  </div>
                )}

                <p className="text-xs whitespace-pre-wrap leading-relaxed text-slate-700">
                  {renderedBody ||
                    "Select a verified template to preview message content..."}
                </p>

                {templateFooter && (
                  <p className="text-xs text-slate-400 italic border-t border-slate-100 pt-1">
                    {templateFooter}
                  </p>
                )}

                <div className="flex items-center justify-end gap-1 text-xs text-slate-400 pt-0.5 font-medium">
                  <span>10:45 AM</span>
                  <span className="text-emerald-600">✓✓</span>
                </div>
              </div>

              {/* Interactive button */}
              {templateButtons.length > 0 && (
                <div className="pt-1 space-y-1.5 w-[95%]">
                  {templateButtons.map((btn, i) => (
                    <div
                      key={i}
                      className="w-full py-2 rounded-lg bg-white text-[#075e54] text-xs font-semibold text-center border border-slate-200 shadow-2xs cursor-pointer hover:bg-emerald-50/70 transition-colors"
                    >
                      {btn}
                    </div>
                  ))}
                </div>
              )}
            </PhoneMockupFrame>
          </div>
        </div>
      )}
    </div>
  );
}

