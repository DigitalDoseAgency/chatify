"use client";

import React, { useState, useTransition } from "react";
import {
  ConversationItemData,
  MessageItemData,
  CustomerServiceWindowState,
  formatDisplayPhoneNumber,
  formatRelativeTime,
  getAvatarColor,
} from "./types";
import {
  XMarkIcon,
  UserIcon,
  PhoneIcon,
  BuildingOfficeIcon,
  MapPinIcon,
  PencilSquareIcon,
  ArrowTopRightOnSquareIcon,
  CheckIcon,
  DocumentDuplicateIcon,
  LockClosedIcon,
  PhotoIcon,
  DocumentTextIcon,
  MicrophoneIcon,
  TagIcon,
  SpinnerIcon,
} from "./icons";
import {
  createContactAction,
  updateContactAction,
  type ContactInput,
} from "@/app/(dashboard)/contacts/actions";

interface UserProfileDrawerProps {
  conversation: ConversationItemData;
  messages?: MessageItemData[];
  serviceWindow?: CustomerServiceWindowState;
  onClose: () => void;
  onContactUpdated?: (updated: Partial<ConversationItemData>) => void;
  onOpenTemplateModal?: () => void;
}

export const UserProfileDrawer: React.FC<UserProfileDrawerProps> = ({
  conversation,
  messages = [],
  serviceWindow,
  onClose,
  onContactUpdated,
  onOpenTemplateModal,
}) => {
  const [activeTab, setActiveTab] = useState<"details" | "media">("details");
  const [copiedPhone, setCopiedPhone] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Conversions API (CAPI) state
  const [isConversionOpen, setIsConversionOpen] = useState(false);
  const [conversionEvent, setConversionEvent] = useState<"Lead" | "Purchase" | "Schedule" | "Contact">("Lead");
  const [conversionValue, setConversionValue] = useState("");
  const [conversionCurrency, setConversionCurrency] = useState("USD");
  const [isSubmittingConversion, setIsSubmittingConversion] = useState(false);
  const [conversionFeedback, setConversionFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const handleReportConversion = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmittingConversion(true);
    setConversionFeedback(null);

    try {
      const res = await fetch("/api/whatsapp/conversions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId: conversation.id,
          eventName: conversionEvent,
          value: conversionValue ? Number(conversionValue) : undefined,
          currency: conversionCurrency,
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        setConversionFeedback({
          type: "error",
          text: data.error || "Failed to report conversion to Meta CAPI.",
        });
      } else {
        setConversionFeedback({
          type: "success",
          text: `Conversion event [${conversionEvent}] successfully sent to Meta CAPI!`,
        });
        setTimeout(() => {
          setIsConversionOpen(false);
          setConversionFeedback(null);
        }, 3000);
      }
    } catch (err: unknown) {
      setConversionFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Network error during CAPI reporting.",
      });
    } finally {
      setIsSubmittingConversion(false);
    }
  };

  // Edit form state
  const [formData, setFormData] = useState<ContactInput>({
    name: conversation.contactName || "",
    phoneNumber: conversation.customerPhoneNumber,
    category: conversation.contactCategory || "",
    company: conversation.contactCompany || "",
    location: conversation.contactLocation || "",
    age: conversation.contactAge ?? "",
    gender: (conversation.contactGender as "male" | "female" | "other") || null,
  });

  const isWindowActive = serviceWindow?.isActive ?? true;
  const hoursLeft = serviceWindow?.hoursRemaining ?? 24;

  const hasContactName = Boolean(
    conversation.contactName && conversation.contactName.trim()
  );
  const contactName = conversation.contactName?.trim();
  const formattedPhone = formatDisplayPhoneNumber(
    conversation.customerPhoneNumber
  );
  const cleanPhone = conversation.customerPhoneNumber.replace(/\D/g, "");

  const initials = hasContactName
    ? contactName!
        .split(" ")
        .filter(Boolean)
        .map((p) => p[0])
        .slice(0, 2)
        .join("")
        .toUpperCase()
    : "";

  const avatarColor = getAvatarColor(
    contactName || conversation.customerPhoneNumber
  );

  const handleCopyPhone = () => {
    if (conversation.customerPhoneNumber) {
      navigator.clipboard.writeText(conversation.customerPhoneNumber);
      setCopiedPhone(true);
      setTimeout(() => setCopiedPhone(false), 2000);
    }
  };

  // Filter media from messages
  const mediaMessages = messages.filter(
    (m) =>
      Boolean(m.mediaUrl) ||
      ["image", "video", "audio", "document"].includes(m.messageType)
  );

  const imageMedias = mediaMessages.filter(
    (m) => m.messageType === "image" || m.mediaMimeType?.startsWith("image/")
  );
  const audioMedias = mediaMessages.filter(
    (m) => m.messageType === "audio" || m.mediaMimeType?.startsWith("audio/")
  );
  const docMedias = mediaMessages.filter(
    (m) =>
      m.messageType === "document" ||
      (!imageMedias.includes(m) && !audioMedias.includes(m) && m.mediaUrl)
  );

  const handleStartEdit = () => {
    setFormData({
      name: conversation.contactName || "",
      phoneNumber: conversation.customerPhoneNumber,
      category: conversation.contactCategory || "",
      company: conversation.contactCompany || "",
      location: conversation.contactLocation || "",
      age: conversation.contactAge ?? "",
      gender: (conversation.contactGender as "male" | "female" | "other") || null,
    });
    setError(null);
    setSuccessMsg(null);
    setIsEditing(true);
  };

  const handleCancelEdit = () => {
    setIsEditing(false);
    setError(null);
  };

  const handleSaveContact = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    startTransition(async () => {
      try {
        let result;
        if (conversation.contactId) {
          // Update existing contact
          result = await updateContactAction(conversation.contactId, formData);
        } else {
          // Create new contact entry for this phone number
          result = await createContactAction(formData);
        }

        if (!result.success) {
          setError(result.error || "Failed to save contact details.");
          return;
        }

        const saved = result.data;
        if (saved && onContactUpdated) {
          onContactUpdated({
            contactId: saved.id,
            contactName: saved.name,
            contactCategory: saved.category,
            contactCompany: saved.company,
            contactLocation: saved.location,
            contactAge: saved.age,
            contactGender: saved.gender,
          });
        }

        setSuccessMsg("Contact saved successfully!");
        setTimeout(() => setSuccessMsg(null), 3000);
        setIsEditing(false);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Error saving contact.");
      }
    });
  };

  return (
    <aside className="w-full h-full flex flex-col bg-white border-l border-slate-200/80 select-none overflow-hidden animate-in slide-in-from-right duration-200 shadow-sm">
      {/* 1. Header with Close Button */}
      <div className="h-16 px-4 sm:px-5 border-b border-slate-200/80 flex items-center justify-between shrink-0 bg-slate-50/70">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
          <h3 className="text-sm font-bold text-slate-800 tracking-tight">
            Contact Profile
          </h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-lg transition-colors cursor-pointer"
          title="Close profile panel"
          aria-label="Close profile"
        >
          <XMarkIcon className="w-5 h-5" />
        </button>
      </div>

      {/* 2. Scrollable Body */}
      <div className="flex-1 overflow-y-auto overscroll-contain divide-y divide-slate-100">
        {/* Profile Hero Card */}
        <div className="p-5 flex flex-col items-center text-center bg-linear-to-b from-slate-50/60 to-white">
          {/* Avatar */}
          <div
            className={`w-20 h-20 rounded-full flex items-center justify-center font-bold text-xl shadow-md border-2 mb-3.5 transition-transform hover:scale-105 ${avatarColor.bg} ${avatarColor.text} ${avatarColor.border}`}
          >
            {hasContactName && initials ? (
              initials
            ) : (
              <UserIcon className="w-10 h-10 opacity-70" />
            )}
          </div>

          {/* Name & Phone */}
          <h2 className="text-base font-bold text-slate-900 leading-tight">
            {hasContactName ? contactName : formattedPhone}
          </h2>
          <div className="flex items-center gap-1.5 mt-1 font-mono text-xs text-slate-500">
            {hasContactName && <span>{formattedPhone}</span>}
            <button
              type="button"
              onClick={handleCopyPhone}
              title={copiedPhone ? "Copied!" : "Copy phone number"}
              className="p-1 hover:text-slate-800 transition-colors cursor-pointer inline-flex items-center gap-1"
            >
              {copiedPhone ? (
                <CheckIcon className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <DocumentDuplicateIcon className="w-3.5 h-3.5" />
              )}
              {!hasContactName && <span className="font-sans text-[11px] text-slate-500">Copy</span>}
            </button>
          </div>

          {/* Badges: Category & Service Window */}
          <div className="flex flex-wrap items-center justify-center gap-1.5 mt-3">
            {conversation.contactCategory ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/80 rounded-full">
                <TagIcon className="w-3 h-3" />
                {conversation.contactCategory}
              </span>
            ) : (
              <span className="text-[11px] text-slate-400 italic">
                No category tag
              </span>
            )}

            {conversation.status && (
              <span
                className={`px-2 py-0.5 text-[11px] font-semibold rounded-full uppercase tracking-wider ${
                  conversation.status === "open"
                    ? "bg-sky-50 text-sky-700 border border-sky-200/80"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                {conversation.status}
              </span>
            )}
          </div>

          {/* Customer Service Window Pill */}
          <div className="w-full mt-4 pt-3 border-t border-slate-100">
            {isWindowActive ? (
              <div className="flex items-center justify-center gap-2 p-2 rounded-xl bg-emerald-50/90 border border-emerald-200/80 text-emerald-800 text-xs font-medium shadow-2xs">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                <span>24h Window Active: ~{hoursLeft}h left</span>
              </div>
            ) : (
              <div className="flex items-center justify-center gap-2 p-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-medium shadow-2xs">
                <LockClosedIcon className="w-4 h-4 text-amber-600 shrink-0" />
                <span>24h Expired • Template Required</span>
              </div>
            )}
          </div>

          {/* Quick Action Buttons */}
          <div className="flex items-center justify-center gap-2 w-full mt-4">
            <a
              href={`https://wa.me/${cleanPhone}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 transition-colors shadow-2xs cursor-pointer"
            >
              <ArrowTopRightOnSquareIcon className="w-3.5 h-3.5" />
              <span>WhatsApp</span>
            </a>

            <button
              type="button"
              onClick={isEditing ? handleCancelEdit : handleStartEdit}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border transition-colors cursor-pointer ${
                isEditing
                  ? "bg-slate-100 text-slate-700 border-slate-300"
                  : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
              }`}
            >
              <PencilSquareIcon className="w-3.5 h-3.5" />
              <span>{isEditing ? "Cancel" : conversation.contactId ? "Edit" : "Save Contact"}</span>
            </button>
          </div>

          {successMsg && (
            <div className="w-full mt-3 p-2 bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs rounded-lg">
              {successMsg}
            </div>
          )}
          {error && (
            <div className="w-full mt-3 p-2 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-lg">
              {error}
            </div>
          )}
        </div>

        {/* Tab Switcher: Overview vs Shared Media */}
        <div className="px-5 pt-3 pb-2 bg-white flex border-b border-slate-100">
          <button
            type="button"
            onClick={() => setActiveTab("details")}
            className={`flex-1 pb-2 text-xs font-bold transition-colors cursor-pointer border-b-2 ${
              activeTab === "details"
                ? "border-emerald-600 text-emerald-700"
                : "border-transparent text-slate-400 hover:text-slate-700"
            }`}
          >
            Details & Activity
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("media")}
            className={`flex-1 pb-2 text-xs font-bold transition-colors cursor-pointer border-b-2 flex items-center justify-center gap-1.5 ${
              activeTab === "media"
                ? "border-emerald-600 text-emerald-700"
                : "border-transparent text-slate-400 hover:text-slate-700"
            }`}
          >
            <span>Shared Media</span>
            {mediaMessages.length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-slate-100 text-slate-600 font-semibold">
                {mediaMessages.length}
              </span>
            )}
          </button>
        </div>

        {/* Tab Content 1: Details */}
        {activeTab === "details" && (
          <div className="p-5 space-y-5">
            {/* Inline Edit Form */}
            {isEditing ? (
              <form onSubmit={handleSaveContact} className="space-y-3.5">
                <div className="flex items-center justify-between pb-1 border-b border-slate-100">
                  <span className="text-xs font-bold text-slate-900">
                    {conversation.contactId ? "Edit Contact Info" : "Save New Contact"}
                  </span>
                  <button
                    type="button"
                    onClick={handleCancelEdit}
                    className="text-xs text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Contact Name
                  </label>
                  <input
                    type="text"
                    value={formData.name || ""}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, name: e.target.value }))
                    }
                    placeholder="e.g. Rahul Sharma"
                    className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Category / Tag
                  </label>
                  <select
                    value={formData.category || ""}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, category: e.target.value }))
                    }
                    className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 bg-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600"
                  >
                    <option value="">None / Uncategorized</option>
                    <option value="Lead">Lead</option>
                    <option value="Customer">Customer</option>
                    <option value="VIP">VIP</option>
                    <option value="Partner">Partner</option>
                    <option value="Support">Support</option>
                    <option value="Wholesale">Wholesale</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Company
                  </label>
                  <input
                    type="text"
                    value={formData.company || ""}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, company: e.target.value }))
                    }
                    placeholder="e.g. Acme Tech"
                    className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Location / City
                  </label>
                  <input
                    type="text"
                    value={formData.location || ""}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, location: e.target.value }))
                    }
                    placeholder="e.g. Mumbai, India"
                    className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Age
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={120}
                      value={formData.age !== null && formData.age !== undefined ? String(formData.age) : ""}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          age: e.target.value ? parseInt(e.target.value, 10) : null,
                        }))
                      }
                      placeholder="e.g. 28"
                      className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Gender
                    </label>
                    <select
                      value={formData.gender || ""}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          gender: (e.target.value as "male" | "female" | "other") || null,
                        }))
                      }
                      className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 bg-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600"
                    >
                      <option value="">Select</option>
                      <option value="male">Male</option>
                      <option value="female">Female</option>
                      <option value="other">Other</option>
                    </select>
                  </div>
                </div>

                <div className="pt-2 flex items-center gap-2">
                  <button
                    type="submit"
                    disabled={isPending}
                    className="flex-1 py-2 px-3 text-xs font-bold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 transition-colors shadow-2xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {isPending ? (
                      <>
                        <SpinnerIcon className="w-3.5 h-3.5" />
                        <span>Saving...</span>
                      </>
                    ) : (
                      <span>Save Details</span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleCancelEdit}
                    disabled={isPending}
                    className="py-2 px-3 text-xs font-medium rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              /* Display View of Contact Details */
              <div className="space-y-4">
                <div className="space-y-3">
                  <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Contact Information
                  </h4>

                  {/* Phone */}
                  <div className="flex items-start gap-3 text-xs">
                    <PhoneIcon className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-slate-500 text-[11px]">Phone Number</p>
                      <p className="font-mono font-medium text-slate-800">
                        {formattedPhone}
                      </p>
                    </div>
                  </div>

                  {/* Company */}
                  <div className="flex items-start gap-3 text-xs">
                    <BuildingOfficeIcon className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-slate-500 text-[11px]">Company / Business</p>
                      <p className="font-medium text-slate-800">
                        {conversation.contactCompany || (
                          <span className="text-slate-400 italic">Not specified</span>
                        )}
                      </p>
                    </div>
                  </div>

                  {/* Location */}
                  <div className="flex items-start gap-3 text-xs">
                    <MapPinIcon className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-slate-500 text-[11px]">Location / City</p>
                      <p className="font-medium text-slate-800">
                        {conversation.contactLocation || (
                          <span className="text-slate-400 italic">Not specified</span>
                        )}
                      </p>
                    </div>
                  </div>

                  {/* Demographics: Age & Gender */}
                  {(conversation.contactAge || conversation.contactGender) && (
                    <div className="flex items-start gap-3 text-xs">
                      <UserIcon className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-slate-500 text-[11px]">Demographics</p>
                        <p className="font-medium text-slate-800 capitalize">
                          {[
                            conversation.contactAge ? `${conversation.contactAge} yrs` : null,
                            conversation.contactGender,
                          ]
                            .filter(Boolean)
                            .join(" • ")}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Contact Created Date */}
                  {conversation.contactCreatedAt && (
                    <div className="flex items-start gap-3 text-xs">
                      <div className="w-4 h-4 text-slate-400 mt-0.5 shrink-0 flex items-center justify-center font-bold text-[10px]">
                        📅
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-slate-500 text-[11px]">Customer Since</p>
                        <p className="font-medium text-slate-800">
                          {new Date(conversation.contactCreatedAt).toLocaleDateString(
                            undefined,
                            {
                              year: "numeric",
                              month: "short",
                              day: "numeric",
                            }
                          )}
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                {/* Ad Campaign Attribution Card */}
                {(conversation.referralSourceId || conversation.referralHeadline) && (
                  <div className="p-3.5 rounded-2xl bg-indigo-50/70 border border-indigo-200/80 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-900 flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse" />
                        <span>Ad Campaign Attribution</span>
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 text-indigo-700">
                        CTWA Lead
                      </span>
                    </div>

                    {conversation.referralImageUrl && (
                      <div className="relative rounded-xl overflow-hidden border border-indigo-200/60 max-h-36 bg-slate-900">
                        <img
                          src={conversation.referralImageUrl}
                          alt="Ad Banner"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}

                    {conversation.referralHeadline && (
                      <div>
                        <p className="text-[11px] text-indigo-600 font-semibold">Ad Headline</p>
                        <p className="text-xs font-bold text-slate-900">
                          {conversation.referralHeadline}
                        </p>
                      </div>
                    )}

                    {conversation.referralBody && (
                      <div>
                        <p className="text-[11px] text-indigo-600 font-semibold">Ad Copy</p>
                        <p className="text-xs text-slate-700 line-clamp-2">
                          {conversation.referralBody}
                        </p>
                      </div>
                    )}

                    <div className="pt-2 border-t border-indigo-200/60 flex items-center justify-between text-[11px]">
                      <div>
                        <span className="text-slate-500">Ad ID: </span>
                        <span className="font-mono text-slate-800 font-semibold">
                          {conversation.referralSourceId || "N/A"}
                        </span>
                      </div>
                      {conversation.referralSourceUrl && (
                        <a
                          href={conversation.referralSourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-indigo-600 hover:text-indigo-800 font-bold flex items-center gap-1"
                        >
                          <span>View Ad</span>
                          <span>↗</span>
                        </a>
                      )}
                    </div>

                    {conversation.ctwaClid && (
                      <div className="p-2 rounded-lg bg-white/80 border border-indigo-100">
                        <span className="text-[10px] text-slate-400 block font-semibold">
                          Click ID (ctwa_clid)
                        </span>
                        <span className="text-[10px] font-mono text-slate-600 truncate block">
                          {conversation.ctwaClid}
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {/* Conversions API (CAPI) Closed Loop Feedback */}
                <div className="p-3.5 rounded-2xl bg-white border border-slate-200/80 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-900">
                        Meta Conversions API (CAPI)
                      </h4>
                      <p className="text-[11px] text-slate-500">
                        Report downstream leads and sales to optimize Meta ad delivery.
                      </p>
                    </div>
                  </div>

                  {!isConversionOpen ? (
                    <button
                      type="button"
                      onClick={() => setIsConversionOpen(true)}
                      className="w-full py-2 px-3 text-xs font-semibold rounded-xl bg-[#075e54] text-white hover:bg-[#064e46] transition-colors shadow-2xs flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <CheckIcon className="w-3.5 h-3.5" />
                      <span>Report Conversion Event</span>
                    </button>
                  ) : (
                    <form onSubmit={handleReportConversion} className="space-y-3 pt-2 border-t border-slate-100">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          Conversion Event Type
                        </label>
                        <select
                          value={conversionEvent}
                          onChange={(e) => setConversionEvent(e.target.value as any)}
                          className="w-full text-xs px-2.5 py-2 rounded-lg border border-slate-200 bg-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20"
                        >
                          <option value="Lead">Qualified Lead</option>
                          <option value="Purchase">Purchase / Deal Closed</option>
                          <option value="Schedule">Meeting / Demo Scheduled</option>
                          <option value="Contact">First Agent Interaction</option>
                        </select>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                            Value (Optional)
                          </label>
                          <input
                            type="number"
                            step="0.01"
                            placeholder="e.g. 150"
                            value={conversionValue}
                            onChange={(e) => setConversionValue(e.target.value)}
                            className="w-full text-xs px-2.5 py-2 rounded-lg border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                            Currency
                          </label>
                          <input
                            type="text"
                            placeholder="USD"
                            value={conversionCurrency}
                            onChange={(e) => setConversionCurrency(e.target.value.toUpperCase())}
                            className="w-full text-xs px-2.5 py-2 rounded-lg border border-slate-200 font-mono focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20"
                          />
                        </div>
                      </div>

                      {conversionFeedback && (
                        <div
                          className={`p-2.5 rounded-lg text-xs font-medium border ${
                            conversionFeedback.type === "success"
                              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                              : "bg-rose-50 text-rose-800 border-rose-200"
                          }`}
                        >
                          {conversionFeedback.text}
                        </div>
                      )}

                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="submit"
                          disabled={isSubmittingConversion}
                          className="flex-1 py-2 px-3 text-xs font-bold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 transition-colors shadow-2xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          {isSubmittingConversion ? (
                            <>
                              <SpinnerIcon className="w-3.5 h-3.5" />
                              <span>Dispatching CAPI...</span>
                            </>
                          ) : (
                            <span>Send to Meta CAPI</span>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setIsConversionOpen(false);
                            setConversionFeedback(null);
                          }}
                          disabled={isSubmittingConversion}
                          className="py-2 px-3 text-xs font-medium rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}
                </div>

                {/* Conversation Stats Card */}
                <div className="pt-3 border-t border-slate-100 space-y-3">
                  <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Live Chat Activity
                  </h4>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                      <p className="text-slate-500 text-[11px] mb-1">Messages</p>
                      <p className="text-sm font-bold text-slate-800">
                        {messages.length} loaded
                      </p>
                    </div>

                    <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                      <p className="text-slate-500 text-[11px] mb-1">Last Active</p>
                      <p className="text-xs font-semibold text-slate-800 truncate">
                        {formatRelativeTime(conversation.lastMessageAt) || "Recently"}
                      </p>
                    </div>
                  </div>

                  {onOpenTemplateModal && (
                    <button
                      type="button"
                      onClick={onOpenTemplateModal}
                      className="w-full py-2 px-3 text-xs font-semibold rounded-xl border border-emerald-200 text-emerald-700 bg-emerald-50/60 hover:bg-emerald-50 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <DocumentTextIcon className="w-3.5 h-3.5" />
                      <span>Send Approved Template</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tab Content 2: Shared Media */}
        {activeTab === "media" && (
          <div className="p-5 space-y-5">
            {/* Images Grid */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <PhotoIcon className="w-3.5 h-3.5 text-slate-500" />
                  <span>Images & Photos</span>
                </span>
                <span className="text-[11px] text-slate-400">
                  {imageMedias.length}
                </span>
              </div>

              {imageMedias.length > 0 ? (
                <div className="grid grid-cols-3 gap-2">
                  {imageMedias.map((img) => (
                    <a
                      key={img.id}
                      href={img.mediaUrl || "#"}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="aspect-square rounded-lg overflow-hidden border border-slate-200 bg-slate-100 group relative block"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={img.mediaUrl || ""}
                        alt="Shared image"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                        loading="lazy"
                      />
                    </a>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400 italic py-2">
                  No images shared in this chat yet.
                </p>
              )}
            </div>

            {/* Voice & Audio */}
            <div className="pt-3 border-t border-slate-100">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <MicrophoneIcon className="w-3.5 h-3.5 text-slate-500" />
                  <span>Audio & Voice Notes</span>
                </span>
                <span className="text-[11px] text-slate-400">
                  {audioMedias.length}
                </span>
              </div>

              {audioMedias.length > 0 ? (
                <div className="space-y-1.5">
                  {audioMedias.map((aud) => (
                    <a
                      key={aud.id}
                      href={aud.mediaUrl || "#"}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between p-2 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-100 text-xs transition-colors"
                    >
                      <span className="truncate text-slate-700">
                        Voice note • {formatRelativeTime(aud.createdAt)}
                      </span>
                      <ArrowTopRightOnSquareIcon className="w-3 h-3 text-slate-400" />
                    </a>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400 italic py-2">
                  No voice messages in this chat.
                </p>
              )}
            </div>

            {/* Documents */}
            <div className="pt-3 border-t border-slate-100">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <DocumentTextIcon className="w-3.5 h-3.5 text-slate-500" />
                  <span>Documents & Files</span>
                </span>
                <span className="text-[11px] text-slate-400">
                  {docMedias.length}
                </span>
              </div>

              {docMedias.length > 0 ? (
                <div className="space-y-1.5">
                  {docMedias.map((doc) => (
                    <a
                      key={doc.id}
                      href={doc.mediaUrl || "#"}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between p-2 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-100 text-xs transition-colors"
                    >
                      <span className="truncate text-slate-700">
                        {doc.content || "Document attachment"}
                      </span>
                      <ArrowTopRightOnSquareIcon className="w-3 h-3 text-slate-400" />
                    </a>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400 italic py-2">
                  No document attachments yet.
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
