"use client";

import React, { useState, useMemo, useEffect } from "react";
import {
  type MetaTemplateCategory,
  type MetaHeaderFormat,
  type MetaTemplateComponent,
  type MetaTemplateButton,
  type CreateTemplatePayload,
  SUPPORTED_LANGUAGES,
  TEMPLATE_CATEGORIES,
  UTILITY_SUB_CATEGORIES,
  validateTemplateName,
  extractTemplateVariables,
} from "@/lib/meta/templates";
import { createTemplateAction } from "@/app/(dashboard)/templates/actions";
import { PhoneMockupFrame } from "@/components/common/PhoneMockupFrame";

interface CreateTemplateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

// Starter presets for common business use cases
interface TemplatePreset {
  id: string;
  title: string;
  category: MetaTemplateCategory;
  subCategory?: string;
  iconType: "package" | "discount" | "calendar" | "otp" | "truck";
  description: string;
  name: string;
  language: string;
  hasHeader: boolean;
  headerFormat?: MetaHeaderFormat;
  headerText: string;
  headerSample: string;
  bodyText: string;
  bodySamples: string[];
  footerText: string;
  buttons: Array<{
    type: string;
    text: string;
    url?: string;
    phone_number?: string;
    example?: string[];
  }>;
  otpType?: "COPY_CODE" | "ONE_TAP" | "ZERO_TAP";
  addSecurityRecommendation?: boolean;
  codeExpirationMinutes?: number;
  otpCopyButtonText?: string;
  otpAutofillButtonText?: string;
  packageName?: string;
  signatureHash?: string;
  zeroTapTermsAccepted?: boolean;
  messageSendTtlSeconds?: number;
}

const TEMPLATE_PRESETS: TemplatePreset[] = [
  {
    id: "order_confirmation",
    title: "Order Confirmation",
    category: "UTILITY",
    subCategory: "ORDER_STATUS",
    iconType: "package",
    description: "Notify customers when their order has been placed and confirmed.",
    name: "order_confirmation_v1",
    language: "en_US",
    hasHeader: true,
    headerFormat: "TEXT",
    headerText: "Order Confirmation #{{1}}",
    headerSample: "ORD-92841",
    bodyText:
      "Hello {{1}},\n\nThank you for your order! We are preparing it for shipment.\n\n*Order Summary:*\n• Item: {{2}}\n• Total Amount: {{3}}\n\nWe will update you as soon as your package is dispatched.",
    bodySamples: ["Alex Morgan", "Wireless Headphones Pro", "$89.00"],
    footerText: "Thank you for choosing our store.",
    buttons: [
      {
        type: "URL",
        text: "Track Order",
        url: "https://example.com/track/{{1}}",
        example: ["https://example.com/track/ORD-92841"],
      },
      { type: "PHONE_NUMBER", text: "Support", phone_number: "+18005550199" },
    ],
  },
  {
    id: "promotional_discount",
    title: "Special Discount Offer",
    category: "MARKETING",
    iconType: "discount",
    description: "Send special discount codes, flash sales, and marketing promotions.",
    name: "flash_sale_promo_v1",
    language: "en_US",
    hasHeader: true,
    headerFormat: "IMAGE",
    headerText: "",
    headerSample: "",
    bodyText:
      "Hey {{1}}!\n\nEnjoy an exclusive *{{2}}% OFF* across our entire catalog this weekend only!\n\nUse your exclusive promo code below during checkout to claim your savings.",
    bodySamples: ["Sarah", "25"],
    footerText: "Valid until Sunday midnight. T&Cs apply.",
    buttons: [
      { type: "COPY_CODE", text: "Copy Coupon", example: ["SAVE25NOW"] },
      { type: "URL", text: "Shop Sale Now", url: "https://example.com/sale" },
    ],
  },
  {
    id: "catalog_showcase",
    title: "Catalog Product Showcase",
    category: "MARKETING",
    iconType: "discount",
    description: "Invite customers to browse your full WhatsApp catalog storefront with a native View catalog button.",
    name: "catalog_showcase_v1",
    language: "en_US",
    hasHeader: true,
    headerFormat: "TEXT",
    headerText: "Seasonal Collection",
    headerSample: "",
    bodyText:
      "Hello {{1}}!\n\nOur new seasonal collection is now available! Browse our complete catalog directly inside WhatsApp to find your favorites.",
    bodySamples: ["Valued Customer"],
    footerText: "Tap below to view all items and order.",
    buttons: [
      {
        type: "CATALOG",
        text: "View catalog",
      },
    ],
  },
  {
    id: "otp_copy_code",
    title: "OTP (Copy Code)",
    category: "AUTHENTICATION",
    iconType: "otp",
    description: "Universal one-click OTP code with clipboard copy button for iOS, Android, and Desktop.",
    name: "auth_otp_copy_v1",
    language: "en_US",
    hasHeader: false,
    headerText: "",
    headerSample: "",
    bodyText: "{{1}} is your verification code.",
    bodySamples: ["482910"],
    footerText: "",
    buttons: [],
    otpType: "COPY_CODE",
    addSecurityRecommendation: true,
    codeExpirationMinutes: 10,
    otpCopyButtonText: "Copy Code",
    messageSendTtlSeconds: 300,
  },
  {
    id: "otp_one_tap",
    title: "One-Tap Autofill OTP",
    category: "AUTHENTICATION",
    iconType: "otp",
    description: "One-Tap OTP verification for Android apps with fallback copy code button.",
    name: "auth_otp_onetap_v1",
    language: "en_US",
    hasHeader: false,
    headerText: "",
    headerSample: "",
    bodyText: "{{1}} is your verification code.",
    bodySamples: ["592814"],
    footerText: "",
    buttons: [],
    otpType: "ONE_TAP",
    addSecurityRecommendation: true,
    codeExpirationMinutes: 5,
    otpCopyButtonText: "Copy Code",
    otpAutofillButtonText: "Autofill",
    packageName: "com.example.app",
    signatureHash: "4f8a9b2c3d1",
    messageSendTtlSeconds: 180,
  },
  {
    id: "otp_zero_tap",
    title: "Zero-Tap Instant OTP",
    category: "AUTHENTICATION",
    iconType: "otp",
    description: "Zero-click background OTP verification for Android apps with fallback buttons.",
    name: "auth_otp_zerotap_v1",
    language: "en_US",
    hasHeader: false,
    headerText: "",
    headerSample: "",
    bodyText: "{{1}} is your verification code.",
    bodySamples: ["710294"],
    footerText: "",
    buttons: [],
    otpType: "ZERO_TAP",
    addSecurityRecommendation: true,
    codeExpirationMinutes: 5,
    otpCopyButtonText: "Copy Code",
    otpAutofillButtonText: "Autofill",
    packageName: "com.example.app",
    signatureHash: "4f8a9b2c3d1",
    zeroTapTermsAccepted: true,
    messageSendTtlSeconds: 120,
  },
  {
    id: "appointment_reminder",
    title: "Appointment Reminder",
    category: "UTILITY",
    subCategory: "BOOKING_STATUS",
    iconType: "calendar",
    description: "Remind clients of upcoming appointments or bookings with quick actions.",
    name: "appointment_reminder_v1",
    language: "en_US",
    hasHeader: true,
    headerFormat: "TEXT",
    headerText: "Upcoming Appointment",
    headerSample: "",
    bodyText:
      "Hi {{1}},\n\nThis is a friendly reminder for your appointment with *{{2}}* scheduled for *{{3}}* at *{{4}}*.\n\nPlease reply or use the buttons below to confirm or reschedule.",
    bodySamples: ["David", "Dr. Emily Smith", "Tomorrow, Oct 14", "10:30 AM"],
    footerText: "Please arrive 10 minutes before your slot.",
    buttons: [
      { type: "QUICK_REPLY", text: "Confirm" },
      { type: "QUICK_REPLY", text: "Reschedule" },
    ],
  },
  {
    id: "delivery_alert",
    title: "Delivery Dispatch Alert",
    category: "UTILITY",
    subCategory: "ORDER_STATUS",
    iconType: "truck",
    description: "Notify customers when their parcel is out for delivery with driver contact.",
    name: "out_for_delivery_alert",
    language: "en_US",
    hasHeader: true,
    headerFormat: "TEXT",
    headerText: "Out For Delivery",
    headerSample: "",
    bodyText:
      "Hi {{1}},\n\nGreat news! Your package #{{2}} is out for delivery with {{3}}.\n\nEstimated Delivery Time: *{{4}}*.",
    bodySamples: [
      "Jessica",
      "TRK-77492",
      "SpeedyCourier",
      "Today before 4:00 PM",
    ],
    footerText: "Delivery notification alert.",
    buttons: [
      {
        type: "URL",
        text: "Live Tracking",
        url: "https://example.com/delivery/{{1}}",
        example: ["https://example.com/delivery/TRK-77492"],
      },
    ],
  },
];

export default function CreateTemplateModal({
  isOpen,
  onClose,
  onSuccess,
}: CreateTemplateModalProps) {
  // Form State
  const [templateName, setTemplateName] = useState("");
  const [category, setCategory] = useState<MetaTemplateCategory>("MARKETING");
  const [subCategory, setSubCategory] = useState("");
  const [language, setLanguage] = useState("en_US");
  const [allowCategoryChange, setAllowCategoryChange] = useState(true);

  // Authentication / OTP Specific State
  const [otpType, setOtpType] = useState<"COPY_CODE" | "ONE_TAP" | "ZERO_TAP">("COPY_CODE");
  const [addSecurityRecommendation, setAddSecurityRecommendation] = useState(true);
  const [hasCodeExpiration, setHasCodeExpiration] = useState(true);
  const [codeExpirationMinutes, setCodeExpirationMinutes] = useState(10);
  const [otpCopyButtonText, setOtpCopyButtonText] = useState("Copy Code");
  const [otpAutofillButtonText, setOtpAutofillButtonText] = useState("Autofill");
  const [packageName, setPackageName] = useState("");
  const [signatureHash, setSignatureHash] = useState("");
  const [zeroTapTermsAccepted, setZeroTapTermsAccepted] = useState(false);
  const [messageSendTtlSeconds, setMessageSendTtlSeconds] = useState(300);

  // Header State
  const [hasHeader, setHasHeader] = useState(false);
  const [headerFormat, setHeaderFormat] = useState<MetaHeaderFormat>("TEXT");
  const [headerText, setHeaderText] = useState("");
  const [headerSample, setHeaderSample] = useState("");

  // Body State
  const [bodyText, setBodyText] = useState(
    "Hello {{1}},\n\nThank you for choosing our service! We are delighted to assist you with {{2}}.\n\nFeel free to reach out if you need anything."
  );
  const [bodySamples, setBodySamples] = useState<Record<string, string>>({
    "1": "John Doe",
    "2": "your recent order",
  });

  // Footer State
  const [hasFooter, setHasFooter] = useState(true);
  const [footerText, setFooterText] = useState("Reply STOP to unsubscribe");

  // Buttons State
  const [buttons, setButtons] = useState<
    Array<{
      type: "QUICK_REPLY" | "URL" | "PHONE_NUMBER" | "COPY_CODE" | "FLOW" | "CATALOG";
      text: string;
      url?: string;
      phone_number?: string;
      example?: string;
      flow_id?: string;
      navigate_screen?: string;
    }>
  >([
    { type: "QUICK_REPLY", text: "Chat with Agent" },
    { type: "URL", text: "Visit Website", url: "https://example.com" },
  ]);

  // UI / Status State
  const [activeTab, setActiveTab] = useState<"builder" | "json">("builder");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [showPresets, setShowPresets] = useState(true);

  // Handle ESC key to close modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isSubmitting) onClose();
    };
    if (isOpen) {
      document.addEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "hidden";
    }
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "unset";
    };
  }, [isOpen, onClose, isSubmitting]);

  // Extract variables in body text dynamically
  const detectedBodyVars = useMemo(() => {
    return extractTemplateVariables(bodyText);
  }, [bodyText]);

  // Extract variables in header text
  const detectedHeaderVars = useMemo(() => {
    return hasHeader && headerFormat === "TEXT"
      ? extractTemplateVariables(headerText)
      : [];
  }, [hasHeader, headerFormat, headerText]);

  // Synchronize sample values when variables change
  useEffect(() => {
    setBodySamples((prev) => {
      const updated: Record<string, string> = { ...prev };
      detectedBodyVars.forEach((v) => {
        if (!updated[v]) {
          updated[v] = `Sample ${v}`;
        }
      });
      return updated;
    });
  }, [detectedBodyVars]);

  // Apply a template preset
  const applyPreset = (preset: (typeof TEMPLATE_PRESETS)[0]) => {
    setTemplateName(preset.name);
    setCategory(preset.category);
    setSubCategory(preset.subCategory || "");
    setLanguage(preset.language);

    if (preset.category === "AUTHENTICATION") {
      setHasHeader(false);
      setHeaderFormat("TEXT");
      setHeaderText("");
      setHeaderSample("");
      setOtpType(preset.otpType || "COPY_CODE");
      setAddSecurityRecommendation(preset.addSecurityRecommendation !== false);
      setHasCodeExpiration(Boolean(preset.codeExpirationMinutes));
      setCodeExpirationMinutes(preset.codeExpirationMinutes || 10);
      setOtpCopyButtonText(preset.otpCopyButtonText || "Copy Code");
      setOtpAutofillButtonText(preset.otpAutofillButtonText || "Autofill");
      setPackageName(preset.packageName || "");
      setSignatureHash(preset.signatureHash || "");
      setZeroTapTermsAccepted(Boolean(preset.zeroTapTermsAccepted));
      setMessageSendTtlSeconds(preset.messageSendTtlSeconds || 300);
      setBodyText("{{1}} is your verification code.");
      setBodySamples({ "1": "482910" });
      setHasFooter(false);
      setFooterText("");
      setButtons([]);
    } else {
      if (!preset.hasHeader) {
        setHasHeader(false);
        setHeaderFormat("TEXT");
        setHeaderText("");
        setHeaderSample("");
      } else {
        setHasHeader(true);
        setHeaderFormat(preset.headerFormat || "TEXT");
        setHeaderText(preset.headerText);
        setHeaderSample(preset.headerSample);
      }

      setBodyText(preset.bodyText);
      const initialSamples: Record<string, string> = {};
      const vars = extractTemplateVariables(preset.bodyText);
      vars.forEach((v, i) => {
        initialSamples[v] = preset.bodySamples[i] || `Value ${v}`;
      });
      setBodySamples(initialSamples);

      setHasFooter(Boolean(preset.footerText));
      setFooterText(preset.footerText || "");

      setButtons(
        preset.buttons.map((b) => ({
          type: b.type as any,
          text: b.text,
          url: (b as any).url || "",
          phone_number: (b as any).phone_number || "",
          example: (b as any).example ? (b as any).example[0] : "",
        }))
      );
    }

    setShowPresets(false);
    setFormError(null);
  };

  // Helper to insert a variable {{1}}, {{2}} into body text
  const insertBodyVariable = () => {
    const nextVarNum = detectedBodyVars.length + 1;
    const varTag = `{{${nextVarNum}}}`;
    setBodyText(
      (prev) =>
        prev +
        (prev.endsWith(" ") || prev.endsWith("\n") || prev === "" ? "" : " ") +
        varTag
    );
  };

  // Helper to add formatting to body text
  const applyTextFormatting = (wrapper: string) => {
    setBodyText((prev) => `${prev} ${wrapper}text${wrapper} `);
  };

  // Add a button
  const addButton = (
    type: "QUICK_REPLY" | "URL" | "PHONE_NUMBER" | "COPY_CODE" | "FLOW" | "CATALOG"
  ) => {
    if (buttons.length >= 5) {
      setFormError("Meta supports a maximum of 5 buttons per template.");
      return;
    }
    if (type === "CATALOG") {
      if (buttons.some((b) => b.type === "CATALOG")) {
        setFormError("Meta allows a maximum of 1 CATALOG button per template.");
        return;
      }
      if (category !== "MARKETING") {
        setCategory("MARKETING");
      }
    }
    const defaultLabels: Record<string, string> = {
      QUICK_REPLY: "Quick Reply",
      URL: "Visit Website",
      PHONE_NUMBER: "Call Us",
      COPY_CODE: "Copy Code",
      FLOW: "Open Flow",
      CATALOG: "View catalog",
    };
    setButtons((prev) => [
      ...prev,
      {
        type,
        text: defaultLabels[type] || "Button",
        url: type === "URL" ? "https://example.com" : undefined,
        phone_number: type === "PHONE_NUMBER" ? "+15551234567" : undefined,
        example: type === "COPY_CODE" ? "PROMO2026" : undefined,
      },
    ]);
  };

  // Remove button
  const removeButton = (index: number) => {
    setButtons((prev) => prev.filter((_, i) => i !== index));
  };

  // Update button field
  const updateButton = (index: number, key: string, value: string) => {
    setButtons((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [key]: value };
      return updated;
    });
  };

  // Substitute variables in preview text
  const previewBodyText = useMemo(() => {
    if (category === "AUTHENTICATION") {
      const parts = ["584920 is your verification code."];
      if (addSecurityRecommendation) {
        parts.push("For your security, do not share this code.");
      }
      return parts.join("\n\n");
    }
    let result = bodyText;
    detectedBodyVars.forEach((v) => {
      const regex = new RegExp(`\\{\\{${v}\\}\\}`, "g");
      const sampleVal = bodySamples[v] || `[${v}]`;
      result = result.replace(regex, sampleVal);
    });
    return result;
  }, [category, addSecurityRecommendation, bodyText, detectedBodyVars, bodySamples]);

  const previewHeaderText = useMemo(() => {
    if (!hasHeader || headerFormat !== "TEXT") return "";
    let result = headerText;
    detectedHeaderVars.forEach((v) => {
      const regex = new RegExp(`\\{\\{${v}\\}\\}`, "g");
      result = result.replace(regex, headerSample || `[${v}]`);
    });
    return result;
  }, [hasHeader, headerFormat, headerText, detectedHeaderVars, headerSample]);

  // Construct Meta API Payload
  const constructPayload = (): CreateTemplatePayload => {
    if (category === "AUTHENTICATION") {
      const components: MetaTemplateComponent[] = [];

      // 1. Body Component (No custom text allowed, only add_security_recommendation)
      components.push({
        type: "BODY",
        add_security_recommendation: addSecurityRecommendation,
      });

      // 2. Footer Component (Code expiration minutes only)
      if (hasCodeExpiration && codeExpirationMinutes > 0) {
        components.push({
          type: "FOOTER",
          code_expiration_minutes: Number(codeExpirationMinutes),
        });
      }

      // 3. Buttons Component (Exactly 1 OTP button)
      const otpButton: MetaTemplateButton = {
        type: "OTP",
        otp_type: otpType,
        text: otpCopyButtonText.trim() || "Copy Code",
      };

      if (otpType === "ONE_TAP" || otpType === "ZERO_TAP") {
        otpButton.autofill_text = otpAutofillButtonText.trim() || "Autofill";
        otpButton.package_name = packageName.trim();
        otpButton.signature_hash = signatureHash.trim();
        otpButton.supported_apps = [
          {
            package_name: packageName.trim(),
            signature_hash: signatureHash.trim(),
          },
        ];
      }

      if (otpType === "ZERO_TAP") {
        otpButton.zero_tap_terms_accepted = zeroTapTermsAccepted;
      }

      components.push({
        type: "BUTTONS",
        buttons: [otpButton],
      });

      const payload: CreateTemplatePayload = {
        name: templateName.trim().toLowerCase(),
        language,
        category: "AUTHENTICATION",
        components,
        message_send_ttl_seconds:
          messageSendTtlSeconds > 0 ? Number(messageSendTtlSeconds) : undefined,
      };

      return payload;
    }

    const components: MetaTemplateComponent[] = [];

    // 1. Header Component
    if (hasHeader) {
      if (headerFormat === "TEXT") {
        const headerComponent: MetaTemplateComponent = {
          type: "HEADER",
          format: "TEXT",
          text: headerText.trim(),
        };
        if (detectedHeaderVars.length > 0) {
          headerComponent.example = {
            header_text: [headerSample.trim() || "Sample Value"],
          };
        }
        components.push(headerComponent);
      } else {
        // Media Header (IMAGE, VIDEO, DOCUMENT, LOCATION)
        components.push({
          type: "HEADER",
          format: headerFormat,
          ...(headerFormat !== "LOCATION"
            ? {
                example: {
                  header_handle: [
                    "4::aW1hZ2UvanBlZw==:ARa...sample_media_handle...",
                  ],
                },
              }
            : {}),
        });
      }
    }

    // 2. Body Component (Required)
    const bodyComponent: MetaTemplateComponent = {
      type: "BODY",
      text: bodyText.trim(),
    };

    if (detectedBodyVars.length > 0) {
      const sampleValues = detectedBodyVars.map(
        (v) => bodySamples[v]?.trim() || `Sample ${v}`
      );
      bodyComponent.example = {
        body_text: [sampleValues],
      };
    }
    components.push(bodyComponent);

    // 3. Footer Component
    if (hasFooter && footerText.trim()) {
      components.push({
        type: "FOOTER",
        text: footerText.trim(),
      });
    }

    // 4. Buttons Component
    if (buttons.length > 0) {
      const metaButtons: MetaTemplateButton[] = buttons.map((btn) => {
        const item: MetaTemplateButton = {
          type: btn.type,
          text: btn.text.trim(),
        };
        if (btn.type === "URL" && btn.url) {
          item.url = btn.url.trim();
          if (btn.url.includes("{{1}}") && btn.example) {
            item.example = [btn.example.trim()];
          }
        }
        if (btn.type === "PHONE_NUMBER" && btn.phone_number) {
          item.phone_number = btn.phone_number.trim();
        }
        if (btn.type === "COPY_CODE" && btn.example) {
          item.example = [btn.example.trim()];
        }
        if (btn.type === "FLOW" && btn.flow_id) {
          item.flow_id = btn.flow_id.trim();
          item.flow_action = "navigate";
          if (btn.navigate_screen) {
            item.navigate_screen = btn.navigate_screen.trim();
          }
        }
        return item;
      });

      components.push({
        type: "BUTTONS",
        buttons: metaButtons,
      });
    }

    const payload: CreateTemplatePayload = {
      name: templateName.trim().toLowerCase(),
      language,
      category,
      components,
      allow_category_change: allowCategoryChange,
    };

    if (category === "UTILITY" && subCategory) {
      payload.sub_category = subCategory;
    }

    return payload;
  };

  // Submit to Meta Cloud API
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    // Client validations
    const nameCheck = validateTemplateName(templateName.trim().toLowerCase());
    if (!nameCheck.isValid) {
      setFormError(nameCheck.error || "Invalid template name");
      return;
    }

    if (category === "AUTHENTICATION") {
      if (hasCodeExpiration && (codeExpirationMinutes < 1 || codeExpirationMinutes > 90)) {
        setFormError("Code expiration time must be between 1 and 90 minutes.");
        return;
      }
      if (otpType === "ONE_TAP" || otpType === "ZERO_TAP") {
        if (!packageName.trim()) {
          setFormError("Android package name is required (e.g. com.company.app).");
          return;
        }
        if (!signatureHash.trim()) {
          setFormError("Android app signature hash is required (e.g. 4f8a9b2c3d1).");
          return;
        }
      }
      if (otpType === "ZERO_TAP" && !zeroTapTermsAccepted) {
        setFormError("You must accept Meta's Zero-Tap Authentication Terms & Conditions.");
        return;
      }
      if (messageSendTtlSeconds && (messageSendTtlSeconds < 30 || messageSendTtlSeconds > 3600)) {
        setFormError("Message Send TTL must be between 30 and 3600 seconds.");
        return;
      }
    } else {
      if (!bodyText.trim()) {
        setFormError("Template body text is required.");
        return;
      }

      if (hasHeader && headerFormat === "TEXT" && !headerText.trim()) {
        setFormError("Header text cannot be empty when text header is enabled.");
        return;
      }

      if (
        hasHeader &&
        headerFormat === "TEXT" &&
        detectedHeaderVars.length > 0 &&
        !headerSample.trim()
      ) {
        setFormError("Please provide a sample value for the header variable.");
        return;
      }

      // Check all body variables have sample values
      for (const v of detectedBodyVars) {
        if (!bodySamples[v] || !bodySamples[v].trim()) {
          setFormError(
            `Please provide a sample value for variable {{${v}}} in the body.`
          );
          return;
        }
      }

      // Check buttons validation
      for (let i = 0; i < buttons.length; i++) {
        const btn = buttons[i];
        if (!btn.text.trim()) {
          setFormError(`Button #${i + 1} label cannot be empty.`);
          return;
        }
        if (btn.type === "URL" && !btn.url?.trim()) {
          setFormError(`Button #${i + 1} URL is required.`);
          return;
        }
        if (btn.type === "PHONE_NUMBER" && !btn.phone_number?.trim()) {
          setFormError(`Button #${i + 1} phone number is required.`);
          return;
        }
      }
    }

    const payload = constructPayload();
    setIsSubmitting(true);

    try {
      const res = await createTemplateAction(payload);
      if (res.success) {
        onSuccess(
          `Template "${payload.name}" was successfully submitted (Status: ${res.data?.status || "PENDING"}).`
        );
        onClose();
      } else {
        setFormError(
          res.error || "Failed to create template."
        );
      }
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "An unexpected error occurred."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  // Render Preset Vector Icon
  const renderPresetIcon = (type: string) => {
    switch (type) {
      case "package":
        return (
          <div className="w-8 h-8 rounded-xl bg-blue-50 border border-blue-200/80 text-blue-600 flex items-center justify-center">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
              <path d="m7.5 4.27 9 5.15" /><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" /><path d="m3.3 7 8.7 5 8.7-5" /><path d="M12 22V12" />
            </svg>
          </div>
        );
      case "discount":
        return (
          <div className="w-8 h-8 rounded-xl bg-purple-50 border border-purple-200/80 text-purple-600 flex items-center justify-center">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
              <path d="M12 2H2v10l9.29 9.29c.94.94 2.48.94 3.42 0l6.58-6.58c.94-.94.94-2.48 0-3.42L12 2Z" /><path d="M7 7h.01" />
            </svg>
          </div>
        );
      case "calendar":
        return (
          <div className="w-8 h-8 rounded-xl bg-sky-50 border border-sky-200/80 text-sky-600 flex items-center justify-center">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
              <rect width="18" height="18" x="3" y="4" rx="2" ry="2" /><line x1="16" x2="16" y1="2" y2="6" /><line x1="8" x2="8" y1="2" y2="6" /><line x1="3" x2="21" y1="10" y2="10" /><path d="m9 16 2 2 4-4" />
            </svg>
          </div>
        );
      case "otp":
        return (
          <div className="w-8 h-8 rounded-xl bg-amber-50 border border-amber-200/80 text-amber-600 flex items-center justify-center">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /><path d="m9 12 2 2 4-4" />
            </svg>
          </div>
        );
      case "truck":
        return (
          <div className="w-8 h-8 rounded-xl bg-emerald-50 border border-emerald-200/80 text-emerald-600 flex items-center justify-center">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
              <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2" /><path d="M15 18H9" /><path d="M19 18h2a1 1 0 0 0 1-1v-5l-4-4h-3v10Z" /><circle cx="7" cy="18" r="2" /><circle cx="17" cy="18" r="2" />
            </svg>
          </div>
        );
      default:
        return (
          <div className="w-8 h-8 rounded-xl bg-slate-50 border border-slate-200 text-slate-600 flex items-center justify-center">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-4 h-4">
              <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z" />
            </svg>
          </div>
        );
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 md:p-6 bg-emerald-950/40 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-6xl bg-white rounded-xl shadow-xl border border-slate-200 overflow-hidden flex flex-col max-h-[94vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header Bar */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between shrink-0 bg-slate-50/70">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#075e54] text-white flex items-center justify-center shadow-xs">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 20 20"
                fill="currentColor"
                className="w-5 h-5"
              >
                <path d="M10.75 4.75a.75.75 0 0 0-1.5 0v4.5h-4.5a.75.75 0 0 0 0 1.5h4.5v4.5a.75.75 0 0 0 1.5 0v-4.5h4.5a.75.75 0 0 0 0-1.5h-4.5v-4.5Z" />
              </svg>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-emerald-950 tracking-tight">
                  Create WhatsApp Message Template
                </h2>
              </div>
              <p className="text-xs text-slate-500">
                Design and submit compliant notification templates for WhatsApp Business.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowPresets(!showPresets)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 transition-colors cursor-pointer shadow-2xs"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 20 20"
                fill="currentColor"
                className="w-3.5 h-3.5 text-amber-500"
              >
                <path d="M15.98 1.804a1 1 0 0 0-1.96 0l-.24 1.192a1 1 0 0 1-.784.785l-1.192.238a1 1 0 0 0 0 1.962l1.192.238a1 1 0 0 1 .785.785l.238 1.192a1 1 0 0 0 1.962 0l.238-1.192a1 1 0 0 1 .785-.785l1.192-.238a1 1 0 0 0 0-1.962l-1.192-.238a1 1 0 0 1-.785-.785l-.238-1.192ZM6.949 5.684a1 1 0 0 0-1.898 0l-.683 2.051a1 1 0 0 1-.633.633l-2.051.683a1 1 0 0 0 0 1.898l2.051.684a1 1 0 0 1 .633.632l.683 2.051a1 1 0 0 0 1.898 0l.683-2.051a1 1 0 0 1 .633-.633l2.051-.683a1 1 0 0 0 0-1.898l-2.051-.684a1 1 0 0 1-.633-.632L6.95 5.684Z" />
              </svg>
              <span>{showPresets ? "Hide Starters" : "Browse Starters"}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="p-2 text-slate-400 hover:text-slate-700 rounded-xl hover:bg-slate-200/60 transition-colors cursor-pointer"
              aria-label="Close"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 20 20"
                fill="currentColor"
                className="w-5 h-5"
              >
                <path d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 0 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22z" />
              </svg>
            </button>
          </div>
        </div>

        {/* Optional Preset Picker Drawer */}
        {showPresets && (
          <div className="bg-slate-50 border-b border-slate-200/90 p-4 shrink-0 animate-in slide-in-from-top-2 duration-150">
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                  className="w-4 h-4 text-emerald-600"
                >
                  <path d="M11.983 1.907a.75.75 0 0 0-1.292-.657l-8.5 9.5A.75.75 0 0 0 2.75 12h6.572l-1.305 6.093a.75.75 0 0 0 1.292.657l8.5-9.5A.75.75 0 0 0 17.25 8h-6.572l1.305-6.093Z" />
                </svg>
                <span>Quick Start from Compliant Presets</span>
                <span className="text-[10px] font-normal text-slate-500">
                  (Click any preset to autofill compliant fields)
                </span>
              </span>
              <button
                type="button"
                onClick={() => setShowPresets(false)}
                className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 cursor-pointer inline-flex items-center gap-1"
              >
                <span>Dismiss</span>
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 16 16"
                  fill="currentColor"
                  className="w-3 h-3 text-slate-400"
                >
                  <path d="M5.28 4.22a.75.75 0 0 0-1.06 1.06L6.94 8l-2.72 2.72a.75.75 0 1 0 1.06 1.06L8 9.06l2.72 2.72a.75.75 0 1 0 1.06-1.06L9.06 8l2.72-2.72a.75.75 0 0 0-1.06-1.06L8 6.94 5.28 4.22Z" />
                </svg>
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2.5">
              {TEMPLATE_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPreset(preset)}
                  className="text-left p-3 rounded-xl bg-white border border-slate-200/90 hover:border-emerald-500 hover:shadow-xs transition-all cursor-pointer flex flex-col justify-between group"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      {renderPresetIcon(preset.iconType)}
                      <span
                        className={`text-[9px] font-bold px-1.5 py-0.5 rounded-md uppercase tracking-wider ${
                          preset.category === "MARKETING"
                            ? "bg-purple-50 text-purple-700 border border-purple-200/80"
                            : preset.category === "UTILITY"
                            ? "bg-blue-50 text-blue-700 border border-blue-200/80"
                            : "bg-amber-50 text-amber-700 border border-amber-200/80"
                        }`}
                      >
                        {preset.category}
                      </span>
                    </div>
                    <p className="text-xs font-bold text-slate-800 mt-2 group-hover:text-emerald-700 transition-colors">
                      {preset.title}
                    </p>
                    <p className="text-[10.5px] text-slate-500 line-clamp-2 mt-0.5 leading-snug">
                      {preset.description}
                    </p>
                  </div>
                  <span className="text-[10px] font-semibold text-emerald-600 mt-2.5 inline-flex items-center gap-1">
                    <span>Use preset</span>
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="currentColor" className="w-3 h-3">
                      <path fillRule="evenodd" d="M6.22 4.22a.75.75 0 0 1 1.06 0l3.25 3.25a.75.75 0 0 1 0 1.06l-3.25 3.25a.75.75 0 0 1-1.06-1.06L8.94 8 6.22 5.28a.75.75 0 0 1 0-1.06Z" clipRule="evenodd" />
                    </svg>
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Error Alert (if any) */}
        {formError && (
          <div className="m-4 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 flex items-start justify-between gap-3 text-xs shrink-0 shadow-2xs">
            <div className="flex items-start gap-2">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 20 20"
                fill="currentColor"
                className="w-4 h-4 text-red-600 shrink-0 mt-0.5"
              >
                <path
                  fillRule="evenodd"
                  d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM8.28 7.22a.75.75 0 0 0-1.06 1.06L8.94 10l-1.72 1.72a.75.75 0 1 0 1.06 1.06L10 11.06l1.72 1.72a.75.75 0 1 0 1.06-1.06L11.06 10l1.72-1.72a.75.75 0 0 0-1.06-1.06L10 8.94 8.28 7.22Z"
                  clipRule="evenodd"
                />
              </svg>
              <div>
                <p className="font-bold text-red-900">Validation Notice</p>
                <p className="text-red-700 mt-0.5">{formError}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setFormError(null)}
              className="text-red-600 hover:text-red-900 p-1 rounded-md hover:bg-red-100 cursor-pointer"
              aria-label="Dismiss error"
            >
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="currentColor" className="w-3.5 h-3.5">
                <path d="M5.28 4.22a.75.75 0 0 0-1.06 1.06L6.94 8l-2.72 2.72a.75.75 0 1 0 1.06 1.06L8 9.06l2.72 2.72a.75.75 0 1 0 1.06-1.06L9.06 8l2.72-2.72a.75.75 0 0 0-1.06-1.06L8 6.94 5.28 4.22Z" />
              </svg>
            </button>
          </div>
        )}

        {/* Main Split-Screen Workspace */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          {/* Left Column: Form Builder (7 cols) */}
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-7 overflow-y-auto p-5 sm:p-6 space-y-6 border-b lg:border-b-0 lg:border-r border-slate-200/90"
          >
            {/* Section 1: Template Name, Category & Language */}
            <div className="space-y-4">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                1. Basic Information
              </h3>

              {/* Template Name */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-800">
                    Template Name <span className="text-red-500">*</span>
                  </label>
                  <span className="text-[10px] text-slate-400 font-medium">
                    lowercase alphanumeric & underscores only
                  </span>
                </div>
                <input
                  type="text"
                  value={templateName}
                  onChange={(e) => {
                    const formatted = e.target.value
                      .toLowerCase()
                      .replace(/[\s-]+/g, "_")
                      .replace(/[^a-z0-9_]/g, "");
                    setTemplateName(formatted);
                  }}
                  placeholder="e.g. order_update_v1"
                  required
                  className="w-full px-3.5 py-2.5 text-xs font-mono rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                />
              </div>

              {/* Category Selector */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-800">
                  Category <span className="text-red-500">*</span>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {TEMPLATE_CATEGORIES.map((cat) => (
                    <button
                      key={cat.value}
                      type="button"
                      onClick={() => setCategory(cat.value)}
                      className={`text-left p-3 rounded-xl border transition-all cursor-pointer ${
                        category === cat.value
                          ? "border-emerald-600 bg-emerald-50/50 ring-1 ring-emerald-600"
                          : "border-slate-200 hover:border-slate-300 bg-white"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-800">
                          {cat.label}
                        </span>
                        {category === cat.value && (
                          <span className="h-2 w-2 rounded-full bg-emerald-600"></span>
                        )}
                      </div>
                      <p className="text-[10.5px] text-slate-500 mt-1 line-clamp-2 leading-tight">
                        {cat.description}
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Language & Sub-Category Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Language */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-800">
                    Language <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-emerald-500 cursor-pointer"
                  >
                    {SUPPORTED_LANGUAGES.map((lang) => (
                      <option key={lang.code} value={lang.code}>
                        {lang.name} ({lang.code})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Subcategory (if Utility) */}
                {category === "UTILITY" ? (
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-800">
                      Utility Sub-Category
                    </label>
                    <select
                      value={subCategory}
                      onChange={(e) => setSubCategory(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-emerald-500 cursor-pointer"
                    >
                      <option value="">General Utility</option>
                      {UTILITY_SUB_CATEGORIES.map((sub) => (
                        <option key={sub.value} value={sub.value}>
                          {sub.label}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div className="flex items-center pt-6">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={allowCategoryChange}
                        onChange={(e) =>
                          setAllowCategoryChange(e.target.checked)
                        }
                        className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 h-4 w-4"
                      />
                      <span className="text-xs text-slate-600">
                        Allow Meta to reassign category if needed
                      </span>
                    </label>
                  </div>
                )}
              </div>
            </div>

            {category === "AUTHENTICATION" ? (
              /* DEDICATED AUTHENTICATION & OTP CONFIGURATION SECTION */
              <div className="space-y-6 animate-in fade-in duration-200">
                {/* Meta Compliance Alert */}
                <div className="p-4 rounded-xl bg-amber-50/80 border border-amber-200 text-amber-900 text-xs space-y-1.5 shadow-2xs">
                  <div className="flex items-center gap-2 font-bold text-amber-950">
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4 text-amber-700 shrink-0">
                      <path fillRule="evenodd" d="M10 1a4.5 4.5 0 0 0-4.5 4.5V9H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2h-.5V5.5A4.5 4.5 0 0 0 10 1Zm3 8V5.5a3 3 0 1 0-6 0V9h6Z" clipRule="evenodd" />
                    </svg>
                    <span>Authentication Template Compliance Policy</span>
                  </div>
                  <p className="text-[11.5px] text-amber-800 leading-relaxed">
                    Authentication templates are strictly managed by Meta to guarantee high delivery rates. Headers, URLs, and custom text are disabled. Meta automatically renders the standardized verification copy: <code className="bg-amber-100 px-1 py-0.5 rounded font-mono font-bold text-amber-900">{"{{1}}"} is your verification code.</code>
                  </p>
                </div>

                {/* 2. OTP Interaction Type */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                      2. OTP Delivery & Button Type <span className="text-red-500">*</span>
                    </h3>
                    <span className="text-[10px] text-slate-500 font-medium">
                      Select delivery interaction
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {/* Copy Code Option */}
                    <button
                      type="button"
                      onClick={() => setOtpType("COPY_CODE")}
                      className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                        otpType === "COPY_CODE"
                          ? "border-emerald-600 bg-emerald-50/50 ring-1 ring-emerald-600 shadow-2xs"
                          : "border-slate-200 hover:border-slate-300 bg-white"
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center">
                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-3.5 h-3.5">
                              <path d="M7 3.5A1.5 1.5 0 0 1 8.5 2h3.879a1.5 1.5 0 0 1 1.06.44l3.122 3.12A1.5 1.5 0 0 1 17 6.622V12.5a1.5 1.5 0 0 1-1.5 1.5h-1v-3.379a3 3 0 0 0-.879-2.121L10.5 5.379A3 3 0 0 0 8.379 4.5H7v-1Z" />
                              <path fillRule="evenodd" d="M4.5 6A1.5 1.5 0 0 0 3 7.5v9A1.5 1.5 0 0 0 4.5 18h7a1.5 1.5 0 0 0 1.5-1.5v-5.879a1.5 1.5 0 0 0-.44-1.06L9.44 6.439A1.5 1.5 0 0 0 8.378 6H4.5Z" clipRule="evenodd" />
                            </svg>
                          </span>
                          {otpType === "COPY_CODE" && (
                            <span className="h-2 w-2 rounded-full bg-emerald-600"></span>
                          )}
                        </div>
                        <h4 className="text-xs font-bold text-emerald-950 mt-2">
                          Copy Code
                        </h4>
                        <p className="text-[10.5px] text-slate-500 mt-1 leading-snug">
                          Copies OTP directly to device clipboard with 1-tap. Universal support (iOS & Android).
                        </p>
                      </div>
                      <span className="text-[9.5px] font-semibold text-emerald-700 mt-2 uppercase tracking-wider">
                        Universal • Recommended
                      </span>
                    </button>

                    {/* One-Tap Autofill Option */}
                    <button
                      type="button"
                      onClick={() => setOtpType("ONE_TAP")}
                      className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                        otpType === "ONE_TAP"
                          ? "border-emerald-600 bg-emerald-50/50 ring-1 ring-emerald-600 shadow-2xs"
                          : "border-slate-200 hover:border-slate-300 bg-white"
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="w-7 h-7 rounded-lg bg-blue-100 text-blue-800 flex items-center justify-center">
                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-3.5 h-3.5">
                              <path fillRule="evenodd" d="M11.3 1.046A1 1 0 0 1 12 2v5h4a1 1 0 0 1 .82 1.573l-7 10A1 1 0 0 1 8 18v-5H4a1 1 0 0 1-.82-1.573l7-10a1 1 0 0 1 1.12-.38Z" clipRule="evenodd" />
                            </svg>
                          </span>
                          {otpType === "ONE_TAP" && (
                            <span className="h-2 w-2 rounded-full bg-emerald-600"></span>
                          )}
                        </div>
                        <h4 className="text-xs font-bold text-emerald-950 mt-2">
                          One-Tap Autofill
                        </h4>
                        <p className="text-[10.5px] text-slate-500 mt-1 leading-snug">
                          Triggers Android autofill handshake to launch app and pass OTP instantly.
                        </p>
                      </div>
                      <span className="text-[9.5px] font-semibold text-blue-700 mt-2 uppercase tracking-wider">
                        Android App SDK
                      </span>
                    </button>

                    {/* Zero-Tap Option */}
                    <button
                      type="button"
                      onClick={() => setOtpType("ZERO_TAP")}
                      className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                        otpType === "ZERO_TAP"
                          ? "border-emerald-600 bg-emerald-50/50 ring-1 ring-emerald-600 shadow-2xs"
                          : "border-slate-200 hover:border-slate-300 bg-white"
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="w-7 h-7 rounded-lg bg-purple-100 text-purple-800 flex items-center justify-center">
                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-3.5 h-3.5">
                              <path fillRule="evenodd" d="M15.312 11.424a5.5 5.5 0 0 1-9.201 2.466l-.312-.31V15a.75.75 0 0 1-1.5 0v-3.25A.75.75 0 0 1 5 11h3.25a.75.75 0 0 1 0 1.5H6.837l.26.26a4 4 0 1 0 6.69-2.072.75.75 0 1 1 1.525.736ZM4.688 8.576a5.5 5.5 0 0 1 9.201-2.466l.312.31V5a.75.75 0 0 1 1.5 0v3.25a.75.75 0 0 1-.75.75H11.75a.75.75 0 0 1 0-1.5h1.413l-.26-.26a4 4 0 1 0-6.69 2.072.75.75 0 1 1-1.525-.736Z" clipRule="evenodd" />
                            </svg>
                          </span>
                          {otpType === "ZERO_TAP" && (
                            <span className="h-2 w-2 rounded-full bg-emerald-600"></span>
                          )}
                        </div>
                        <h4 className="text-xs font-bold text-emerald-950 mt-2">
                          Zero-Tap Instant
                        </h4>
                        <p className="text-[10.5px] text-slate-500 mt-1 leading-snug">
                          Silent background broadcast auto-fills OTP without requiring WhatsApp button click.
                        </p>
                      </div>
                      <span className="text-[9.5px] font-semibold text-purple-700 mt-2 uppercase tracking-wider">
                        Zero-Click Background
                      </span>
                    </button>
                  </div>
                </div>

                <hr className="border-slate-200/80" />

                {/* 3. Security Disclaimer & Expiration Settings */}
                <div className="space-y-4">
                  <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                    3. Security & Expiration Policies
                  </h3>

                  {/* Security Recommendation Toggle */}
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <label className="text-xs font-bold text-slate-800 block cursor-pointer">
                        Add Security Recommendation
                      </label>
                      <p className="text-[11px] text-slate-500">
                        Appends official disclaimer: <em>&quot;For your security, do not share this code.&quot;</em>
                      </p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={addSecurityRecommendation}
                        onChange={(e) => setAddSecurityRecommendation(e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-600"></div>
                    </label>
                  </div>

                  {/* Expiration Notice Toggle & Input */}
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <label className="text-xs font-bold text-slate-800 block cursor-pointer">
                          Add Code Expiration Notice (Footer)
                        </label>
                        <p className="text-[11px] text-slate-500">
                          Appends official notice: <em>&quot;This code expires in {codeExpirationMinutes} minutes.&quot;</em>
                        </p>
                      </div>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input
                          type="checkbox"
                          checked={hasCodeExpiration}
                          onChange={(e) => setHasCodeExpiration(e.target.checked)}
                          className="sr-only peer"
                        />
                        <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-600"></div>
                      </label>
                    </div>

                    {hasCodeExpiration && (
                      <div className="pt-2 border-t border-slate-200/80 flex items-center gap-3">
                        <div className="w-32">
                          <label className="text-[10px] font-bold text-slate-600 block mb-1">
                            Validity (1-90 Mins)
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={90}
                            value={codeExpirationMinutes}
                            onChange={(e) => setCodeExpirationMinutes(parseInt(e.target.value, 10) || 1)}
                            className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-white font-mono font-bold text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                          />
                        </div>
                        <div className="flex items-center gap-1.5 pt-4 flex-wrap">
                          {[5, 10, 15, 30].map((mins) => (
                            <button
                              key={mins}
                              type="button"
                              onClick={() => setCodeExpirationMinutes(mins)}
                              className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg border transition-colors cursor-pointer ${
                                codeExpirationMinutes === mins
                                  ? "bg-emerald-100 text-emerald-800 border-emerald-300 font-bold"
                                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-100"
                              }`}
                            >
                              {mins}m
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Message Send TTL (Seconds) */}
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold text-slate-800">
                        Delivery Time-To-Live (message_send_ttl_seconds)
                      </label>
                      <span className="text-[10.5px] font-mono font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                        {messageSendTtlSeconds}s ({Math.round(messageSendTtlSeconds / 60)} min)
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500">
                      If the recipient&apos;s phone is offline, Meta drops the message after this period to avoid delivering expired OTPs. (Range: 30–3600 seconds).
                    </p>
                    <div className="flex items-center gap-2 pt-1">
                      <input
                        type="range"
                        min={30}
                        max={600}
                        step={30}
                        value={messageSendTtlSeconds}
                        onChange={(e) => setMessageSendTtlSeconds(parseInt(e.target.value, 10))}
                        className="flex-1 accent-emerald-600 cursor-pointer"
                      />
                      <input
                        type="number"
                        min={30}
                        max={3600}
                        value={messageSendTtlSeconds}
                        onChange={(e) => setMessageSendTtlSeconds(parseInt(e.target.value, 10) || 300)}
                        className="w-20 px-2 py-1 text-xs rounded-lg border border-slate-200 bg-white font-mono text-center font-bold text-slate-800"
                      />
                    </div>
                  </div>
                </div>

                <hr className="border-slate-200/80" />

                {/* 4. Button & Android Integration Settings */}
                <div className="space-y-3.5">
                  <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                    4. Button Labels & Application Settings
                  </h3>

                  {/* Copy Button Label */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold text-slate-800">
                        {otpType === "COPY_CODE" ? "Button Label" : "Fallback Copy Button Label"} (max 25 chars) <span className="text-red-500">*</span>
                      </label>
                      <span className="text-[10px] text-slate-400">
                        {otpCopyButtonText.length}/25
                      </span>
                    </div>
                    <input
                      type="text"
                      maxLength={25}
                      value={otpCopyButtonText}
                      onChange={(e) => setOtpCopyButtonText(e.target.value)}
                      placeholder="e.g. Copy Code"
                      className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    />
                  </div>

                  {/* One-Tap & Zero-Tap Android App Credentials */}
                  {(otpType === "ONE_TAP" || otpType === "ZERO_TAP") && (
                    <div className="p-4 rounded-xl bg-blue-50/60 border border-blue-200 space-y-3">
                      <div className="flex items-center gap-1.5 text-blue-900 font-bold text-xs">
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4 text-blue-700">
                          <path fillRule="evenodd" d="M10 2a6 6 0 0 0-6 6v3.586l-.707.707A1 1 0 0 0 4 14h12a1 1 0 0 0 .707-1.707L16 11.586V8a6 6 0 0 0-6-6ZM8 16a2 2 0 1 0 4 0H8Z" clipRule="evenodd" />
                        </svg>
                        <span>Android Application Credentials (Required for {otpType})</span>
                      </div>

                      {/* Autofill Button Label */}
                      <div className="space-y-1">
                        <div className="flex items-center justify-between">
                          <label className="text-[11px] font-bold text-slate-700">
                            Autofill Button Label (max 25 chars)
                          </label>
                          <span className="text-[10px] text-slate-400">
                            {otpAutofillButtonText.length}/25
                          </span>
                        </div>
                        <input
                          type="text"
                          maxLength={25}
                          value={otpAutofillButtonText}
                          onChange={(e) => setOtpAutofillButtonText(e.target.value)}
                          placeholder="e.g. Autofill"
                          className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div className="space-y-1">
                          <label className="text-[11px] font-bold text-slate-700">
                            Android Package Name <span className="text-red-500">*</span>
                          </label>
                          <input
                            type="text"
                            value={packageName}
                            onChange={(e) => setPackageName(e.target.value)}
                            placeholder="e.g. com.company.app"
                            className="w-full px-3 py-1.5 text-xs font-mono rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="text-[11px] font-bold text-slate-700">
                            App Signature Hash (11-chars base64) <span className="text-red-500">*</span>
                          </label>
                          <input
                            type="text"
                            value={signatureHash}
                            onChange={(e) => setSignatureHash(e.target.value)}
                            placeholder="e.g. 4f8a9b2c3d1"
                            className="w-full px-3 py-1.5 text-xs font-mono rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                          />
                        </div>
                      </div>

                      {/* Zero-Tap Terms Acceptance */}
                      {otpType === "ZERO_TAP" && (
                        <div className="pt-2 border-t border-blue-200/80">
                          <label className="flex items-start gap-2.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={zeroTapTermsAccepted}
                              onChange={(e) => setZeroTapTermsAccepted(e.target.checked)}
                              className="mt-0.5 rounded border-slate-300 text-purple-600 focus:ring-purple-500 h-4 w-4"
                            />
                            <span className="text-[11px] text-slate-700 leading-snug">
                              <strong>Zero-Tap Terms Acceptance:</strong> I confirm that our Android app integrates Meta&apos;s Zero-Tap verification protocol securely and I accept Meta&apos;s Zero-Tap Terms and Conditions.
                            </span>
                          </label>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <>
                <hr className="border-slate-200/80" />

            {/* Section 2: Header Component */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                  2. Header (Optional)
                </h3>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hasHeader}
                    onChange={(e) => setHasHeader(e.target.checked)}
                    className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 h-4 w-4"
                  />
                  <span className="text-xs font-semibold text-slate-700">
                    Include Header
                  </span>
                </label>
              </div>

              {hasHeader && (
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3 animate-in fade-in duration-150">
                  {/* Header Format Tabs */}
                  <div className="flex items-center gap-1.5 p-1 bg-white rounded-xl border border-slate-200 w-fit flex-wrap">
                    {(
                      [
                        "TEXT",
                        "IMAGE",
                        "VIDEO",
                        "DOCUMENT",
                        "LOCATION",
                      ] as MetaHeaderFormat[]
                    ).map((fmt) => (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() => setHeaderFormat(fmt)}
                        className={`px-3 py-1 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                          headerFormat === fmt
                            ? "bg-[#075e54] text-white shadow-xs font-semibold"
                            : "text-slate-600 hover:text-emerald-950 hover:bg-slate-100"
                        }`}
                      >
                        {fmt}
                      </button>
                    ))}
                  </div>

                  {headerFormat === "TEXT" ? (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-bold text-slate-700">
                          Header Text (max 60 chars)
                        </label>
                        <span className="text-[10px] text-slate-400">
                          {headerText.length}/60
                        </span>
                      </div>
                      <input
                        type="text"
                        maxLength={60}
                        value={headerText}
                        onChange={(e) => setHeaderText(e.target.value)}
                        placeholder="e.g. Order Confirmation #{{1}}"
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
                      />

                      {detectedHeaderVars.length > 0 && (
                        <div className="pt-1">
                          <label className="text-[10px] font-bold text-slate-600 block mb-1">
                            Sample Value for Header Variable ({`{{1}}`})
                          </label>
                          <input
                            type="text"
                            value={headerSample}
                            onChange={(e) => setHeaderSample(e.target.value)}
                            placeholder="e.g. ORD-12345"
                            className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
                          />
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="p-3 bg-white rounded-xl border border-dashed border-slate-300 text-center text-xs text-slate-500 space-y-1">
                      <p className="font-semibold text-slate-700">
                        {headerFormat} Header Selected
                      </p>
                      <p className="text-[11px]">
                        When sending campaigns with this template, you will
                        attach an authentic {headerFormat.toLowerCase()} file.
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>

            <hr className="border-slate-200/80" />

            {/* Section 3: Body Component (Required) */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                    3. Body Message <span className="text-red-500">*</span>
                  </h3>
                </div>
                <span className="text-[10px] text-slate-400">
                  {bodyText.length}/1024 characters
                </span>
              </div>

              {/* Formatting Toolbar */}
              <div className="flex items-center gap-1.5 p-1.5 bg-slate-50 rounded-xl border border-slate-200 flex-wrap">
                <button
                  type="button"
                  onClick={insertBodyVariable}
                  className="px-2.5 py-1 text-xs font-bold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 transition-colors cursor-pointer shadow-2xs flex items-center gap-1"
                  title="Insert dynamic variable like {{1}}"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="currentColor" className="w-3 h-3">
                    <path d="M8.75 3.75a.75.75 0 0 0-1.5 0v3.5h-3.5a.75.75 0 0 0 0 1.5h3.5v3.5a.75.75 0 0 0 1.5 0v-3.5h3.5a.75.75 0 0 0 0-1.5h-3.5v-3.5Z" />
                  </svg>
                  <span>Variable {`{{${detectedBodyVars.length + 1}}}`}</span>
                </button>

                <div className="h-4 w-px bg-slate-300 mx-1"></div>

                <button
                  type="button"
                  onClick={() => applyTextFormatting("*")}
                  className="px-2 py-1 text-xs font-bold text-slate-700 hover:bg-slate-200 rounded-md transition-colors cursor-pointer"
                  title="Bold text (*text*)"
                >
                  B
                </button>
                <button
                  type="button"
                  onClick={() => applyTextFormatting("_")}
                  className="px-2 py-1 text-xs italic font-medium text-slate-700 hover:bg-slate-200 rounded-md transition-colors cursor-pointer"
                  title="Italic text (_text_)"
                >
                  I
                </button>
                <button
                  type="button"
                  onClick={() => applyTextFormatting("~")}
                  className="px-2 py-1 text-xs line-through text-slate-700 hover:bg-slate-200 rounded-md transition-colors cursor-pointer"
                  title="Strikethrough (~text~)"
                >
                  S
                </button>
                <button
                  type="button"
                  onClick={() => applyTextFormatting("```")}
                  className="px-2 py-1 text-xs font-mono text-slate-700 hover:bg-slate-200 rounded-md transition-colors cursor-pointer"
                  title="Monospace code"
                >
                  &lt;/&gt;
                </button>
              </div>

              {/* Textarea */}
              <textarea
                rows={5}
                maxLength={1024}
                value={bodyText}
                onChange={(e) => setBodyText(e.target.value)}
                placeholder="Write your WhatsApp message body here. Use {{1}}, {{2}} for dynamic customer parameters."
                required
                className="w-full px-3.5 py-2.5 text-xs text-slate-800 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 leading-relaxed font-sans"
              />

              {/* Dynamic Sample Values Form for Meta Review */}
              {detectedBodyVars.length > 0 && (
                <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200/80 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 20 20"
                        fill="currentColor"
                        className="w-4 h-4 text-amber-700"
                      >
                        <path
                          fillRule="evenodd"
                          d="M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-7-4a1 1 0 1 1-2 0 1 1 0 0 1 2 0ZM9 9a.75.75 0 0 0 0 1.5h.253a.25.25 0 0 1 .244.304l-.459 2.066A1.75 1.75 0 0 0 10.747 15H11a.75.75 0 0 0 0-1.5h-.253a.25.25 0 0 1-.244-.304l.459-2.066A1.75 1.75 0 0 0 9.253 9H9Z"
                          clipRule="evenodd"
                        />
                      </svg>
                      <span>Variable Sample Values (Required by Meta)</span>
                    </span>
                    <span className="text-[10px] text-amber-700 font-medium">
                      Meta uses these to review your template
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {detectedBodyVars.map((v) => (
                      <div key={v} className="space-y-1">
                        <label className="text-[10.5px] font-mono font-bold text-slate-700">
                          {`{{${v}}}`} Sample Value
                        </label>
                        <input
                          type="text"
                          value={bodySamples[v] || ""}
                          onChange={(e) =>
                            setBodySamples((prev) => ({
                              ...prev,
                              [v]: e.target.value,
                            }))
                          }
                          placeholder={`Sample text for {{${v}}}`}
                          className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white focus:outline-none focus:ring-1 focus:ring-amber-500"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <hr className="border-slate-200/80" />

            {/* Section 4: Footer Component */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                  4. Footer (Optional)
                </h3>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hasFooter}
                    onChange={(e) => setHasFooter(e.target.checked)}
                    className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 h-4 w-4"
                  />
                  <span className="text-xs font-semibold text-slate-700">
                    Include Footer
                  </span>
                </label>
              </div>

              {hasFooter && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-700">
                      Footer Text (max 60 chars)
                    </label>
                    <span className="text-[10px] text-slate-400">
                      {footerText.length}/60
                    </span>
                  </div>
                  <input
                    type="text"
                    maxLength={60}
                    value={footerText}
                    onChange={(e) => setFooterText(e.target.value)}
                    placeholder="e.g. Reply STOP to unsubscribe"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                </div>
              )}
            </div>

            <hr className="border-slate-200/80" />

            {/* Section 5: Buttons Component */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                  5. Action Buttons ({buttons.length}/5)
                </h3>

                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => addButton("QUICK_REPLY")}
                    disabled={buttons.length >= 5}
                    className="px-2.5 py-1 text-[11px] font-semibold rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 transition-colors cursor-pointer disabled:opacity-50 inline-flex items-center gap-1"
                  >
                    <span>+ Quick Reply</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => addButton("URL")}
                    disabled={buttons.length >= 5}
                    className="px-2.5 py-1 text-[11px] font-semibold rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 transition-colors cursor-pointer disabled:opacity-50 inline-flex items-center gap-1"
                  >
                    <span>+ URL</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => addButton("PHONE_NUMBER")}
                    disabled={buttons.length >= 5}
                    className="px-2.5 py-1 text-[11px] font-semibold rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 transition-colors cursor-pointer disabled:opacity-50 inline-flex items-center gap-1"
                  >
                    <span>+ Phone</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => addButton("COPY_CODE")}
                    disabled={buttons.length >= 5}
                    className="px-2.5 py-1 text-[11px] font-semibold rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 transition-colors cursor-pointer disabled:opacity-50 inline-flex items-center gap-1"
                  >
                    <span>+ Copy Code</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => addButton("CATALOG")}
                    disabled={buttons.length >= 5 || buttons.some((b) => b.type === "CATALOG")}
                    className="px-2.5 py-1 text-[11px] font-semibold rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 transition-colors cursor-pointer disabled:opacity-50 inline-flex items-center gap-1"
                  >
                    <span>+ Catalog</span>
                  </button>
                </div>
              </div>

              {buttons.length === 0 ? (
                <p className="text-xs text-slate-400 italic">
                  No interactive buttons attached to this template.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {buttons.map((btn, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-600"></span>
                          <span>
                            Button #{idx + 1} ({btn.type})
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() => removeButton(idx)}
                          className="text-[11px] font-semibold text-red-500 hover:text-red-700 cursor-pointer inline-flex items-center gap-1"
                        >
                          <span>Remove</span>
                          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="currentColor" className="w-3 h-3">
                            <path d="M5.28 4.22a.75.75 0 0 0-1.06 1.06L6.94 8l-2.72 2.72a.75.75 0 1 0 1.06 1.06L8 9.06l2.72 2.72a.75.75 0 1 0 1.06-1.06L9.06 8l2.72-2.72a.75.75 0 0 0-1.06-1.06L8 6.94 5.28 4.22Z" />
                          </svg>
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {btn.type !== "CATALOG" ? (
                          <div>
                            <label className="text-[10px] font-bold text-slate-500 block mb-1">
                              Button Label (max 25 chars)
                            </label>
                            <input
                              type="text"
                              maxLength={25}
                              value={btn.text}
                              onChange={(e) =>
                                updateButton(idx, "text", e.target.value)
                              }
                              placeholder="e.g. Visit Website"
                              className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
                            />
                          </div>
                        ) : (
                          <div className="sm:col-span-2 p-2.5 bg-emerald-50/70 border border-emerald-200/80 rounded-lg text-xs text-emerald-900 space-y-1">
                            <div className="font-semibold flex items-center gap-1">
                              <span>Fixed Button Action:</span>
                              <span className="font-mono bg-white px-1.5 py-0.5 rounded border border-emerald-200">View catalog</span>
                            </div>
                            <p className="text-[11px] text-emerald-700">
                              Meta automatically localizes this button on the customer&apos;s device to open your active connected catalog storefront.
                            </p>
                          </div>
                        )}

                        {btn.type === "URL" && (
                          <div>
                            <label className="text-[10px] font-bold text-slate-500 block mb-1">
                              Target Website URL
                            </label>
                            <input
                              type="text"
                              value={btn.url || ""}
                              onChange={(e) =>
                                updateButton(idx, "url", e.target.value)
                              }
                              placeholder="https://example.com"
                              className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
                            />
                          </div>
                        )}

                        {btn.type === "PHONE_NUMBER" && (
                          <div>
                            <label className="text-[10px] font-bold text-slate-500 block mb-1">
                              Phone Number (with Country Code)
                            </label>
                            <input
                              type="text"
                              value={btn.phone_number || ""}
                              onChange={(e) =>
                                updateButton(
                                  idx,
                                  "phone_number",
                                  e.target.value
                                )
                              }
                              placeholder="+15551234567"
                              className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
                            />
                          </div>
                        )}

                        {btn.type === "COPY_CODE" && (
                          <div>
                            <label className="text-[10px] font-bold text-slate-500 block mb-1">
                              Sample Promo / OTP Code
                            </label>
                            <input
                              type="text"
                              value={btn.example || ""}
                              onChange={(e) =>
                                updateButton(idx, "example", e.target.value)
                              }
                              placeholder="e.g. DISCOUNT25"
                              className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
              </>
            )}

            {/* Bottom Form Action Buttons */}
            <div className="pt-4 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 transition-colors cursor-pointer shadow-2xs hover:border-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg text-xs font-semibold text-white bg-[#075e54] hover:bg-[#064e46] shadow-xs hover:shadow-sm transition-all cursor-pointer disabled:opacity-50"
              >
                {isSubmitting ? (
                  <>
                    <svg
                      className="animate-spin -ml-1 mr-1 h-3.5 w-3.5 text-white"
                      xmlns="http://www.w3.org/2000/svg"
                      fill="none"
                      viewBox="0 0 24 24"
                    >
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      ></circle>
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                      ></path>
                    </svg>
                    <span>Submitting Template...</span>
                  </>
                ) : (
                  <>
                    <span>Submit Template</span>
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 20 20"
                      fill="currentColor"
                      className="w-3.5 h-3.5"
                    >
                      <path
                        fillRule="evenodd"
                        d="M3 10a.75.75 0 0 1 .75-.75h10.638L10.23 5.29a.75.75 0 1 1 1.04-1.08l5.5 5.25a.75.75 0 0 1 0 1.08l-5.5 5.25a.75.75 0 1 1-1.04-1.08l4.158-3.96H3.75A.75.75 0 0 1 3 10Z"
                        clipRule="evenodd"
                      />
                    </svg>
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Right Column: Live Smartphone Preview (5 cols) */}
          <div className="lg:col-span-5 bg-slate-100/70 p-5 sm:p-6 flex flex-col justify-between overflow-y-auto">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse"></span>
                  <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                    Live WhatsApp Simulator
                  </h4>
                </div>
                <div className="flex items-center gap-1 p-0.5 bg-slate-200/80 rounded-lg text-[10px] font-semibold">
                  <button
                    type="button"
                    onClick={() => setActiveTab("builder")}
                    className={`px-2 py-0.5 rounded cursor-pointer ${
                      activeTab === "builder"
                        ? "bg-white text-emerald-950 shadow-2xs font-bold"
                        : "text-slate-600 hover:text-emerald-950"
                    }`}
                  >
                    Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("json")}
                    className={`px-2 py-0.5 rounded cursor-pointer ${
                      activeTab === "json"
                        ? "bg-white text-emerald-950 shadow-2xs font-bold"
                        : "text-slate-600 hover:text-emerald-950"
                    }`}
                  >
                    JSON
                  </button>
                </div>
              </div>

              {activeTab === "builder" ? (
                /* Smartphone Mockup Container */
                <div className="flex flex-col items-center">
                  <PhoneMockupFrame
                    theme="light"
                    businessName="Business Official"
                    businessSubtitle="Official Business Account"
                    isVerified={true}
                    maxWidth="max-w-[360px]"
                  >
                    {/* WhatsApp Message Bubble Container with Tail */}
                    <div className="relative max-w-[95%]">
                      {/* Bubble */}
                      <div className="relative bg-white rounded-xl rounded-tl-none border border-slate-200/90 shadow-[0_1px_0.5px_rgba(11,20,26,0.13)] p-3 space-y-2 text-[#111b21]">
                        {/* WhatsApp Left Tail SVG */}
                        <svg
                          viewBox="0 0 8 13"
                          height="13"
                          width="8"
                          className="absolute top-0 -left-2 text-white fill-current drop-shadow-2xs"
                        >
                          <path d="M1.533 3.568L8 12.137V0H2.812C1.042 0 .474 2.156 1.533 3.568z" />
                        </svg>

                        {/* Header Preview */}
                        {category !== "AUTHENTICATION" && hasHeader && (
                          <div className="pb-1 border-b border-slate-100">
                            {headerFormat === "TEXT" ? (
                              <h4 className="font-bold text-xs sm:text-[13px] text-[#111b21] leading-snug">
                                {previewHeaderText ||
                                  "Header text goes here..."}
                              </h4>
                            ) : (
                              <div className="rounded-lg bg-slate-100 border border-slate-200 p-4 flex flex-col items-center justify-center gap-1.5 text-center">
                                <div className="w-8 h-8 rounded-lg bg-white border border-slate-200 text-slate-600 flex items-center justify-center shadow-2xs">
                                  {headerFormat === "IMAGE" && (
                                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-4 h-4 text-slate-700">
                                      <rect width="18" height="18" x="3" y="3" rx="2" /><circle cx="9" cy="9" r="2" /><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
                                    </svg>
                                  )}
                                  {headerFormat === "VIDEO" && (
                                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-4 h-4 text-slate-700">
                                      <polygon points="5 3 19 12 5 21 5 3" />
                                    </svg>
                                  )}
                                  {headerFormat === "DOCUMENT" && (
                                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-4 h-4 text-slate-700">
                                      <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z" /><polyline points="14 2 14 8 20 8" />
                                    </svg>
                                  )}
                                  {headerFormat === "LOCATION" && (
                                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-4 h-4 text-slate-700">
                                      <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" /><circle cx="12" cy="10" r="3" />
                                    </svg>
                                  )}
                                </div>
                                <span className="text-[10px] font-mono font-bold text-slate-600 uppercase tracking-wider">
                                  {headerFormat}_HEADER
                                </span>
                              </div>
                            )}
                          </div>
                        )}

                        {/* Body Text */}
                        <div className="text-[12.5px] text-[#111b21] leading-[18px] whitespace-pre-line break-words font-sans">
                          {previewBodyText ||
                            "Message body will appear here..."}
                        </div>

                        {/* Footer Text */}
                        {category === "AUTHENTICATION" ? (
                          hasCodeExpiration && codeExpirationMinutes > 0 && (
                            <p className="text-[10.5px] text-[#667781] font-medium pt-0.5">
                              This code expires in {codeExpirationMinutes} minute{codeExpirationMinutes > 1 ? "s" : ""}.
                            </p>
                          )
                        ) : (
                          hasFooter && footerText.trim() && (
                            <p className="text-[10.5px] text-[#667781] font-medium pt-0.5">
                              {footerText}
                            </p>
                          )
                        )}

                        {/* Timestamp & Double Blue Ticks */}
                        <div className="flex items-center justify-end gap-1 pt-0.5 text-[10px] text-[#667781]">
                          <span>10:45 AM</span>
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            viewBox="0 0 20 20"
                            fill="currentColor"
                            className="w-3.5 h-3.5 text-[#53bdeb]"
                          >
                            <path
                              fillRule="evenodd"
                              d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z"
                              clipRule="evenodd"
                            />
                          </svg>
                        </div>
                      </div>

                      {/* Attached Interactive Buttons in WhatsApp Style */}
                      {category === "AUTHENTICATION" ? (
                        <div className="space-y-1.5 pt-1.5">
                          {(otpType === "ONE_TAP" || otpType === "ZERO_TAP") && (
                            <div className="w-full flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-xl border border-slate-200/90 bg-white text-[#008069] font-bold text-[11.5px] shadow-xs text-center">
                              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-3.5 h-3.5 text-[#008069]">
                                <path fillRule="evenodd" d="M10 2a6 6 0 0 0-6 6v3.586l-.707.707A1 1 0 0 0 4 14h12a1 1 0 0 0 .707-1.707L16 11.586V8a6 6 0 0 0-6-6ZM8 16a2 2 0 1 0 4 0H8Z" clipRule="evenodd" />
                              </svg>
                              <span>{otpAutofillButtonText.trim() || "Autofill"}</span>
                              {otpType === "ZERO_TAP" && (
                                <span className="text-[9px] font-mono px-1 py-0.2 bg-purple-100 text-purple-700 rounded ml-1">
                                  Zero-Tap
                                </span>
                              )}
                            </div>
                          )}
                          <div className="w-full flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg border border-slate-200/90 bg-white text-[#075e54] font-semibold text-[11.5px] shadow-2xs text-center">
                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-3.5 h-3.5 text-[#075e54]">
                              <path d="M7 3.5A1.5 1.5 0 0 1 8.5 2h3.879a1.5 1.5 0 0 1 1.06.44l3.122 3.12A1.5 1.5 0 0 1 17 6.622V12.5a1.5 1.5 0 0 1-1.5 1.5h-1v-3.379a3 3 0 0 0-.879-2.121L10.5 5.379A3 3 0 0 0 8.379 4.5H7v-1Z" />
                              <path fillRule="evenodd" d="M4.5 6A1.5 1.5 0 0 0 3 7.5v9A1.5 1.5 0 0 0 4.5 18h7a1.5 1.5 0 0 0 1.5-1.5v-5.879a1.5 1.5 0 0 0-.44-1.06L9.44 6.439A1.5 1.5 0 0 0 8.378 6H4.5Z" clipRule="evenodd" />
                            </svg>
                            <span>{otpCopyButtonText.trim() || "Copy Code"}</span>
                          </div>
                        </div>
                      ) : (
                        buttons.length > 0 && (
                          <div className="space-y-1.5 pt-1.5">
                            {buttons.map((btn, idx) => (
                              <div
                                key={idx}
                                className="w-full flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg border border-slate-200/90 bg-white text-[#075e54] font-semibold text-[11.5px] shadow-2xs text-center"
                              >
                                {btn.type === "URL" && (
                                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-3.5 h-3.5 text-[#008069]">
                                    <path fillRule="evenodd" d="M4.25 5.5a.75.75 0 0 0-.75.75v8.5c0 .414.336.75.75.75h8.5a.75.75 0 0 0 .75-.75v-4a.75.75 0 0 1 1.5 0v4A2.25 2.25 0 0 1 12.75 17h-8.5A2.25 2.25 0 0 1 2 14.75v-8.5A2.25 2.25 0 0 1 4.25 4h4a.75.75 0 0 1 0 1.5h-4Z" clipRule="evenodd" />
                                    <path fillRule="evenodd" d="M6.194 12.753a.75.75 0 0 0 1.06.053L16.5 4.44v2.81a.75.75 0 0 0 1.5 0v-4.5a.75.75 0 0 0-.75-.75h-4.5a.75.75 0 0 0 0 1.5h2.553l-9.056 8.194a.75.75 0 0 0-.053 1.06Z" clipRule="evenodd" />
                                  </svg>
                                )}
                                {btn.type === "PHONE_NUMBER" && (
                                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-3.5 h-3.5 text-[#008069]">
                                    <path fillRule="evenodd" d="M2 3.5A1.5 1.5 0 0 1 3.5 2h1.148a1.5 1.5 0 0 1 1.465 1.175l.716 3.223a1.5 1.5 0 0 1-1.052 1.767l-.933.267c-.41.117-.643.555-.48.95a11.542 11.542 0 0 0 6.254 6.254c.395.163.833-.07.95-.48l.267-.933a1.5 1.5 0 0 1 1.767-1.052l3.223.716A1.5 1.5 0 0 1 18 15.352V16.5a1.5 1.5 0 0 1-1.5 1.5H15c-1.149 0-2.263-.15-3.326-.43A13.022 13.022 0 0 1 2.43 8.326 13.019 13.019 0 0 1 2 5V3.5Z" clipRule="evenodd" />
                                  </svg>
                                )}
                                {btn.type === "COPY_CODE" && (
                                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-3.5 h-3.5 text-[#008069]">
                                    <path d="M7 3.5A1.5 1.5 0 0 1 8.5 2h3.879a1.5 1.5 0 0 1 1.06.44l3.122 3.12A1.5 1.5 0 0 1 17 6.622V12.5a1.5 1.5 0 0 1-1.5 1.5h-1v-3.379a3 3 0 0 0-.879-2.121L10.5 5.379A3 3 0 0 0 8.379 4.5H7v-1Z" />
                                    <path fillRule="evenodd" d="M4.5 6A1.5 1.5 0 0 0 3 7.5v9A1.5 1.5 0 0 0 4.5 18h7a1.5 1.5 0 0 0 1.5-1.5v-5.879a1.5 1.5 0 0 0-.44-1.06L9.44 6.439A1.5 1.5 0 0 0 8.378 6H4.5Z" clipRule="evenodd" />
                                  </svg>
                                )}
                                {btn.type === "QUICK_REPLY" && (
                                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-3.5 h-3.5 text-[#008069]">
                                    <path fillRule="evenodd" d="M10 2c-4.418 0-8 3.134-8 7 0 1.76.745 3.37 1.99 4.6-.298 1.042-.907 2.12-1.782 2.872a.75.75 0 0 0 .542 1.278c2.25 0 4.092-.934 5.093-1.637.702.126 1.436.187 2.157.187 4.418 0 8-3.134 8-7s-3.582-7-8-7Z" clipRule="evenodd" />
                                  </svg>
                                )}
                                {btn.type === "FLOW" && (
                                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-3.5 h-3.5 text-[#008069]">
                                    <path fillRule="evenodd" d="M2 4.75A.75.75 0 0 1 2.75 4h14.5a.75.75 0 0 1 0 1.5H2.75A.75.75 0 0 1 2 4.75ZM2 10a.75.75 0 0 1 .75-.75h14.5a.75.75 0 0 1 0 1.5H2.75A.75.75 0 0 1 2 10Zm0 5.25a.75.75 0 0 1 .75-.75h14.5a.75.75 0 0 1 0 1.5H2.75a.75.75 0 0 1-.75-.75Z" clipRule="evenodd" />
                                  </svg>
                                )}
                                {btn.type === "CATALOG" && (
                                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-3.5 h-3.5 text-[#008069]">
                                    <path fillRule="evenodd" d="M6 3.75A2.75 2.75 0 0 1 8.75 1h2.5A2.75 2.75 0 0 1 14 3.75v1.5h2.25c.966 0 1.75.784 1.75 1.75v9.5A2.75 2.75 0 0 1 15.25 19H4.75A2.75 2.75 0 0 1 2 16.25v-9.5C2 5.784 2.784 5 3.75 5H6v-1.5Zm1.5 1.5h5v-1.5a1.25 1.25 0 0 0-1.25-1.25h-2.5A1.25 1.25 0 0 0 7.5 3.75v1.5Z" clipRule="evenodd" />
                                  </svg>
                                )}
                                <span>{btn.text}</span>
                              </div>
                            ))}
                          </div>
                        )
                      )}
                    </div>
                  </PhoneMockupFrame>

                  {/* Phone Footer Bottom Bar */}
                  <div className="mt-3 text-center text-xs text-slate-500 font-medium">
                    Category:{" "}
                    <span className="font-bold text-emerald-600 uppercase">
                      {category}
                    </span>
                  </div>
                </div>
              ) : (
                /* Template JSON View */
                <div className="bg-emerald-950 text-emerald-300 p-4 rounded-xl font-mono text-[11px] overflow-x-auto max-h-[420px] leading-relaxed border border-emerald-900/60 shadow-inner">
                  <pre>{JSON.stringify(constructPayload(), null, 2)}</pre>
                </div>
              )}
            </div>

            <div className="mt-4 p-3 bg-white rounded-xl border border-slate-200 text-[11px] text-slate-500 space-y-1">
              <p className="font-bold text-slate-700">
                WhatsApp Template Guidelines
              </p>
              <p>
                Templates are typically evaluated within minutes. Ensure variable numbers are in sequence and promotional content is categorized as Marketing.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
