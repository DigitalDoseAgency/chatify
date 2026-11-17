"use client";

import React, { useState, useTransition, useEffect } from "react";
import Link from "next/link";
import WhatsAppProfilePictureModal from "./WhatsAppProfilePictureModal";
import WhatsAppDisplayNameModal from "./WhatsAppDisplayNameModal";
import ConnectWhatsAppButton from "./ConnectWhatsAppButton";
import DisconnectWhatsAppModal from "./DisconnectWhatsAppModal";
import SelectAdAccountModal from "./SelectAdAccountModal";
import {
  META_VERTICALS,
  VERTICAL_LABELS,
  type MetaVertical,
} from "@/lib/validations/profile";
import { formatMessagingTier } from "@/lib/meta/constants";
import { type SessionUser } from "@/lib/auth";
import { type BusinessCredential } from "@/lib/db/schema";

export interface WhatsAppProfileData {
  about?: string | null;
  address?: string | null;
  description?: string | null;
  email?: string | null;
  vertical?: string | null;
  websites?: string[];
  profilePictureUrl?: string | null;
}

export interface WhatsAppAccountData {
  wabaId: string;
  phoneNumberId: string;
  displayPhoneNumber?: string | null;
  verifiedName?: string | null;
  nameStatus?: string | null;
  newDisplayName?: string | null;
  newNameStatus?: string | null;
  qualityRating?: string | null;
  messagingLimitTier?: string | null;
  status?: string | null;
  codeVerificationStatus?: string | null;
}

export interface WhatsAppProfileClientProps {
  initialProfile: WhatsAppProfileData | null;
  initialAccount: WhatsAppAccountData | null;
  isConnected: boolean;
  isTokenExpired?: boolean;
  initialSyncedAt?: string | null;
  initialError?: string | null;
  user?: SessionUser;
  fullUser?: any;
  userPlan?: any;
  credential?: BusinessCredential | null;
}

export default function WhatsAppProfileClient({
  initialProfile,
  initialAccount,
  isConnected: propIsConnected,
  isTokenExpired: propIsTokenExpired,
  initialSyncedAt,
  initialError,
  user,
  fullUser,
  userPlan,
  credential,
}: WhatsAppProfileClientProps) {
  const hasActivePlan = Boolean(
    user?.hasActivePlan !== undefined ? user.hasActivePlan : userPlan?.activePlan
  );

  // Sub-tab selection state: "whatsapp" (WABA profile) vs "account" (User credentials & security)
  const [activeSubTab, setActiveSubTab] = useState<"whatsapp" | "account">("whatsapp");

  // Connection & Profile state
  const [isConnected, setIsConnected] = useState(propIsConnected);
  const [isDisconnectModalOpen, setIsDisconnectModalOpen] = useState(false);
  const [isSelectAdAccountModalOpen, setIsSelectAdAccountModalOpen] = useState(false);
  const [isTokenExpired, setIsTokenExpired] = useState(propIsTokenExpired ?? false);

  // Sync prop changes into local isConnected state
  useEffect(() => {
    setIsConnected(propIsConnected);
  }, [propIsConnected]);

  // Check if URL has ?select_ad_account=true after Meta OAuth callback
  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("select_ad_account") === "true") {
        setIsSelectAdAccountModalOpen(true);
        const newUrl = new URL(window.location.href);
        newUrl.searchParams.delete("select_ad_account");
        window.history.replaceState({}, "", newUrl.toString());
      }
    }
  }, []);

  const [profile, setProfile] = useState<WhatsAppProfileData>(
    initialProfile || {
      about: "",
      address: "",
      description: "",
      email: "",
      vertical: "UNDEFINED",
      websites: [],
      profilePictureUrl: null,
    },
  );
  const [account, setAccount] = useState<WhatsAppAccountData | null>(
    initialAccount,
  );
  const [syncedAt, setSyncedAt] = useState<string | null>(
    initialSyncedAt || null,
  );

  // Form edit state for WhatsApp Business Profile
  const [formData, setFormData] = useState({
    about: initialProfile?.about || "",
    address: initialProfile?.address || "",
    description: initialProfile?.description || "",
    email: initialProfile?.email || "",
    vertical: (initialProfile?.vertical as MetaVertical) || "UNDEFINED",
    websites:
      initialProfile?.websites && initialProfile.websites.length > 0
        ? initialProfile.websites
        : [""],
  });

  // User Account Form State
  const [userForm, setUserForm] = useState({
    username: fullUser?.username || user?.username || "",
    email: fullUser?.email || user?.email || "",
    phoneNumber: fullUser?.phoneNumber || "",
  });
  const [isSavingUser, setIsSavingUser] = useState(false);
  const [userSaveMessage, setUserSaveMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Password Change Form State
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
    showPassword: false,
  });
  const [isSavingPassword, setIsSavingPassword] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Opt-out Keywords and Confirmation Message State
  const defaultKeywords = ["STOP", "UNSUBSCRIBE", "CANCEL", "OPT OUT", "QUIT"];
  const defaultOptOutMessage =
    "You have been successfully unsubscribed and will no longer receive messages from us. If you ever need assistance or wish to reconnect in the future, please feel free to message us anytime. Have a wonderful day!";

  const [optOutKeywords, setOptOutKeywords] = useState<string[]>(
    Array.isArray(fullUser?.optOutKeywords) && fullUser.optOutKeywords.length > 0
      ? fullUser.optOutKeywords
      : defaultKeywords
  );
  const [newKeywordInput, setNewKeywordInput] = useState("");
  const [optOutMessage, setOptOutMessage] = useState<string>(
    fullUser?.optOutMessage || defaultOptOutMessage
  );
  const [isSavingOptOut, setIsSavingOptOut] = useState(false);
  const [optOutSaveMessage, setOptOutSaveMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Load latest opt-out preferences from profile API
  useEffect(() => {
    async function loadUserProfile() {
      try {
        const res = await fetch("/api/user/profile");
        if (res.ok) {
          const json = await res.json();
          if (json.success && json.data) {
            if (Array.isArray(json.data.optOutKeywords) && json.data.optOutKeywords.length > 0) {
              setOptOutKeywords(json.data.optOutKeywords);
            }
            if (json.data.optOutMessage) {
              setOptOutMessage(json.data.optOutMessage);
            }
          }
        }
      } catch {
        // Fallback to initial values
      }
    }
    loadUserProfile();
  }, []);

  const handleAddKeyword = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const clean = newKeywordInput.trim().toUpperCase();
    if (!clean) return;
    if (optOutKeywords.includes(clean)) {
      setOptOutSaveMessage({
        type: "error",
        text: `Keyword "${clean}" is already in your list.`,
      });
      return;
    }
    setOptOutKeywords([...optOutKeywords, clean]);
    setNewKeywordInput("");
    setOptOutSaveMessage(null);
  };

  const handleRemoveKeyword = (keywordToRemove: string) => {
    if (optOutKeywords.length <= 1) {
      setOptOutSaveMessage({
        type: "error",
        text: "At least one opt-out keyword is required to maintain compliance.",
      });
      return;
    }
    setOptOutKeywords(optOutKeywords.filter((k) => k !== keywordToRemove));
    setOptOutSaveMessage(null);
  };

  const handleResetKeywords = () => {
    setOptOutKeywords(defaultKeywords);
    setOptOutMessage(defaultOptOutMessage);
    setOptOutSaveMessage(null);
  };

  const handleSaveOptOutSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setOptOutSaveMessage(null);
    if (optOutKeywords.length === 0) {
      setOptOutSaveMessage({
        type: "error",
        text: "Please add at least one opt-out keyword.",
      });
      return;
    }

    setIsSavingOptOut(true);
    try {
      const res = await fetch("/api/user/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          optOutKeywords,
          optOutMessage: optOutMessage.trim(),
        }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to save opt-out keywords.");
      }

      setOptOutSaveMessage({
        type: "success",
        text: "Opt-out keywords and response message saved successfully.",
      });
    } catch (err: any) {
      setOptOutSaveMessage({
        type: "error",
        text: err.message || "Failed to save opt-out keywords.",
      });
    } finally {
      setIsSavingOptOut(false);
    }
  };

  // UI state
  const [isSaving, startSaveTransition] = useTransition();
  const [isSyncing, startSyncTransition] = useTransition();
  const [isPictureModalOpen, setIsPictureModalOpen] = useState(false);
  const [isConfirmRemoveOpen, setIsConfirmRemoveOpen] = useState(false);
  const [isRemovingPicture, setIsRemovingPicture] = useState(false);
  const [isDisplayNameModalOpen, setIsDisplayNameModalOpen] = useState(false);
  const [displayNameModalTab, setDisplayNameModalTab] = useState<"update" | "register">("update");
  const [statusMessage, setStatusMessage] = useState<{
    type: "success" | "error" | "warning";
    text: string;
  } | null>(initialError ? { type: "error", text: initialError } : null);

  const handleDisplayNameSuccess = (updated: Partial<WhatsAppAccountData>) => {
    setAccount((prev) => (prev ? { ...prev, ...updated } : null));
    setStatusMessage({
      type: "success",
      text: "WhatsApp Business display name status updated.",
    });
  };

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [hasCopied, setHasCopied] = useState<string | null>(null);

  // Picture removal handler
  const handleRemovePicture = async () => {
    setIsRemovingPicture(true);
    setStatusMessage(null);

    try {
      const res = await fetch("/api/whatsapp/profile/picture", {
        method: "DELETE",
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to remove WhatsApp profile picture.");
      }

      setProfile((prev) => ({
        ...prev,
        profilePictureUrl: null,
      }));

      setStatusMessage({
        type: "success",
        text: data.message || "WhatsApp profile picture removed successfully.",
      });

      setIsConfirmRemoveOpen(false);
    } catch (err) {
      setStatusMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to remove profile picture.",
      });
      setIsConfirmRemoveOpen(false);
    } finally {
      setIsRemovingPicture(false);
    }
  };

  // Relative time helper
  const getRelativeTimeString = (dateStr?: string | null): string => {
    if (!dateStr) return "Never synced";
    try {
      const now = new Date().getTime();
      const synced = new Date(dateStr).getTime();
      const diffSecs = Math.floor((now - synced) / 1000);
      if (diffSecs < 60) return "Just now";
      if (diffSecs < 3600) return `${Math.floor(diffSecs / 60)} min ago`;
      if (diffSecs < 86400) return `${Math.floor(diffSecs / 3600)} hr ago`;
      return new Date(dateStr).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return "Recently";
    }
  };

  // Copy helper
  const handleCopy = (textToCopy: string, identifier: string) => {
    if (!textToCopy) return;
    navigator.clipboard.writeText(textToCopy);
    setHasCopied(identifier);
    setTimeout(() => setHasCopied(null), 2000);
  };

  // Website list managers
  const handleWebsiteChange = (index: number, val: string) => {
    const updated = [...formData.websites];
    updated[index] = val;
    setFormData((prev) => ({ ...prev, websites: updated }));
  };

  const handleAddWebsite = () => {
    if (formData.websites.length < 2) {
      setFormData((prev) => ({ ...prev, websites: [...prev.websites, ""] }));
    }
  };

  const handleRemoveWebsite = (index: number) => {
    const updated = formData.websites.filter((_, i) => i !== index);
    setFormData((prev) => ({
      ...prev,
      websites: updated.length === 0 ? [""] : updated,
    }));
  };

  // Reset form to last known WhatsApp profile
  const handleReset = () => {
    setFormData({
      about: profile.about || "",
      address: profile.address || "",
      description: profile.description || "",
      email: profile.email || "",
      vertical: (profile.vertical as MetaVertical) || "UNDEFINED",
      websites:
        profile.websites && profile.websites.length > 0
          ? profile.websites
          : [""],
    });
    setFieldErrors({});
    setStatusMessage(null);
  };

  // Submit WhatsApp profile changes to Meta API
  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    setFieldErrors({});
    setStatusMessage(null);

    const cleanedWebsites = formData.websites
      .map((w) => w.trim())
      .filter((w) => w.length > 0);

    const payload = {
      about: formData.about.trim(),
      description: formData.description.trim(),
      address: formData.address.trim(),
      email: formData.email.trim(),
      vertical: formData.vertical,
      websites: cleanedWebsites,
    };

    startSaveTransition(async () => {
      try {
        const res = await fetch("/api/whatsapp/profile", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        const data = await res.json();

        if (!res.ok || !data.success) {
          if (data.errors) {
            setFieldErrors(data.errors);
          }
          if (data.isTokenExpired) {
            setIsTokenExpired(true);
          }
          throw new Error(data.error || "Failed to update profile.");
        }

        setProfile((prev) => ({
          ...prev,
          ...data.profile,
        }));
        if (data.profile?.about !== undefined) {
          setFormData((prev) => ({
            ...prev,
            about: data.profile.about || "",
          }));
        }
        if (data.syncedAt) {
          setSyncedAt(data.syncedAt);
        }
        setStatusMessage({
          type: "success",
          text: "WhatsApp Business Profile updated successfully on Meta!",
        });
      } catch (err) {
        setStatusMessage({
          type: "error",
          text: err instanceof Error ? err.message : "Failed to update profile.",
        });
      }
    });
  };

  // Sync profile directly from Meta Cloud API
  const handleSync = () => {
    setStatusMessage(null);
    setFieldErrors({});

    startSyncTransition(async () => {
      try {
        const res = await fetch("/api/whatsapp/profile/sync", {
          method: "POST",
        });

        const data = await res.json();

        if (!res.ok || !data.success) {
          if (data.isTokenExpired) {
            setIsTokenExpired(true);
          }
          throw new Error(data.error || "Failed to sync profile from Meta.");
        }

        if (data.profile) {
          setProfile(data.profile);
          setFormData({
            about: data.profile.about || "",
            address: data.profile.address || "",
            description: data.profile.description || "",
            email: data.profile.email || "",
            vertical: (data.profile.vertical as MetaVertical) || "UNDEFINED",
            websites:
              data.profile.websites && data.profile.websites.length > 0
                ? data.profile.websites
                : [""],
          });
        }

        if (data.account) {
          setAccount(data.account);
        }

        if (data.syncedAt) {
          setSyncedAt(data.syncedAt);
        }

        setStatusMessage({
          type: "success",
          text: "Profile synchronized from Meta Cloud API.",
        });
      } catch (err) {
        setStatusMessage({
          type: "error",
          text:
            err instanceof Error
              ? err.message
              : "Unable to sync with WhatsApp right now. Please try again.",
        });
      }
    });
  };

  // Save User Account Profile
  const handleSaveUserProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setUserSaveMessage(null);
    if (!userForm.username.trim() || !userForm.email.trim()) {
      setUserSaveMessage({ type: "error", text: "Username and Email are required." });
      return;
    }

    setIsSavingUser(true);
    try {
      const res = await fetch("/api/user/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: userForm.username.trim(),
          email: userForm.email.trim(),
          phoneNumber: userForm.phoneNumber.trim() || null,
        }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to update profile.");
      }

      setUserSaveMessage({
        type: "success",
        text: json.message || "Account profile updated successfully.",
      });
    } catch (err: any) {
      setUserSaveMessage({
        type: "error",
        text: err.message || "Failed to update profile.",
      });
    } finally {
      setIsSavingUser(false);
    }
  };

  // Save Password Change
  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordMessage(null);
    if (!passwordForm.currentPassword) {
      setPasswordMessage({ type: "error", text: "Current password is required." });
      return;
    }
    if (passwordForm.newPassword.length < 8) {
      setPasswordMessage({
        type: "error",
        text: "New password must be at least 8 characters long.",
      });
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordMessage({
        type: "error",
        text: "New password and confirmation do not match.",
      });
      return;
    }

    setIsSavingPassword(true);
    try {
      const res = await fetch("/api/user/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword: passwordForm.currentPassword,
          newPassword: passwordForm.newPassword,
        }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to change password.");
      }

      setPasswordMessage({
        type: "success",
        text: "Password updated successfully.",
      });
      setPasswordForm({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
        showPassword: false,
      });
    } catch (err: any) {
      setPasswordMessage({
        type: "error",
        text: err.message || "Failed to change password.",
      });
    } finally {
      setIsSavingPassword(false);
    }
  };

  // Resolved phone number for display
  const effectivePhoneNumber =
    account?.displayPhoneNumber ||
    fullUser?.phoneNumber ||
    userForm.phoneNumber ||
    null;

  return (
    <div className="space-y-6">
      {/* Expired Token Alert Banner */}
      {isTokenExpired && isConnected && (
        <div className="p-4 sm:p-5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 animate-in fade-in slide-in-from-top-2">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="w-5 h-5"
                viewBox="0 0 20 20"
                fill="currentColor"
              >
                <path
                  fillRule="evenodd"
                  d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495zM10 5a.75.75 0 01.75.75v3.5a.75.75 0 01-1.5 0v-3.5A.75.75 0 0110 5zm0 9a1 1 0 100-2 1 1 0 000 2z"
                  clipRule="evenodd"
                />
              </svg>
            </div>
            <div>
              <h4 className="text-sm font-bold text-amber-900">
                WhatsApp Connection Expired
              </h4>
              <p className="text-xs text-amber-700 mt-0.5">
                Your Meta OAuth access token has expired. Please reconnect your
                account to update or synchronize your profile.
              </p>
            </div>
          </div>
          <ConnectWhatsAppButton
            variant="secondary"
            className="text-xs py-2 px-4 shrink-0"
            isReconnecting={true}
          >
            Reconnect WhatsApp
          </ConnectWhatsAppButton>
        </div>
      )}

      {/* Global Status Message Toast/Banner */}
      {statusMessage && (
        <div
          className={`p-4 rounded-2xl border shadow-xs flex items-center justify-between gap-3 text-xs font-semibold animate-in fade-in ${
            statusMessage.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-900"
              : statusMessage.type === "warning"
              ? "bg-amber-50 border-amber-200 text-amber-900"
              : "bg-red-50 border-red-200 text-red-900"
          }`}
        >
          <div className="flex items-center gap-2.5">
            {statusMessage.type === "success" ? (
              <span className="flex h-2 w-2 rounded-full bg-emerald-500" />
            ) : statusMessage.type === "warning" ? (
              <span className="flex h-2 w-2 rounded-full bg-amber-500" />
            ) : (
              <span className="flex h-2 w-2 rounded-full bg-red-500" />
            )}
            <span>{statusMessage.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* Top Profile Hero Card - Responsive layout with no overflow or squishing */}
      <div className="relative overflow-hidden rounded-3xl bg-white border border-slate-200/90 shadow-xs p-5 sm:p-6 lg:p-7">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          {/* Avatar & Identity details */}
          <div className="flex items-start sm:items-center gap-4 sm:gap-5 min-w-0 flex-1">
            <div className="relative group shrink-0">
              <div className="relative h-20 w-20 sm:h-22 sm:w-22 rounded-2xl ring-4 ring-slate-100 shadow-md overflow-hidden bg-slate-100 flex items-center justify-center">
                {profile.profilePictureUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={profile.profilePictureUrl}
                    alt={account?.verifiedName || user?.username || "WhatsApp Profile"}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="h-full w-full bg-gradient-to-br from-emerald-600 to-teal-700 text-white flex items-center justify-center font-bold text-2xl sm:text-3xl shadow-inner">
                    {account?.verifiedName
                      ? account.verifiedName.charAt(0).toUpperCase()
                      : user?.username
                      ? user.username.charAt(0).toUpperCase()
                      : "W"}
                  </div>
                )}
              </div>

              {isConnected && (
                <button
                  type="button"
                  onClick={() => setIsPictureModalOpen(true)}
                  className="absolute inset-0 rounded-2xl bg-slate-900/50 text-white opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-[10px] font-semibold cursor-pointer backdrop-blur-2xs"
                  title="Change Profile Picture"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="w-4 h-4 mb-0.5"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"
                    />
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      d="M15 13a3 3 0 11-6 0 3 3 0 016 0z"
                    />
                  </svg>
                  <span>Edit</span>
                </button>
              )}
            </div>

            <div className="space-y-1.5 min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight truncate max-w-md">
                  {account?.verifiedName || user?.username || "WhatsApp Business"}
                </h1>
                {isConnected && (() => {
                  const status = account?.nameStatus?.toUpperCase();
                  if (status === "APPROVED") {
                    return (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                        <svg className="w-3 h-3 text-emerald-600" viewBox="0 0 20 20" fill="currentColor">
                          <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                        </svg>
                        Approved
                      </span>
                    );
                  }
                  if (status === "AVAILABLE_WITHOUT_REVIEW") {
                    return (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        Verified
                      </span>
                    );
                  }
                  if (status === "PENDING_REVIEW") {
                    return (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200 shrink-0">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                        In Review
                      </span>
                    );
                  }
                  if (status === "DECLINED") {
                    return (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-red-50 text-red-700 border border-red-200 shrink-0">
                        <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
                        Declined
                      </span>
                    );
                  }
                  return (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                      {account?.nameStatus || "Connected"}
                    </span>
                  );
                })()}

                {/* Account Role Badge */}
                {user && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-700 border border-slate-200 shrink-0">
                    {user.role}
                  </span>
                )}
              </div>

              {/* Resolved Phone display with icon */}
              <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-slate-700">
                <svg
                  className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-600 shrink-0"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z"
                  />
                </svg>
                <span>{effectivePhoneNumber || (isConnected ? "Phone ID: " + account?.phoneNumberId : "No phone registered")}</span>
                {account?.status && isConnected && (
                  <span className="text-[10px] font-bold px-2 py-0.2 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                    {account.status}
                  </span>
                )}
              </div>

              {/* WhatsApp About quote */}
              {profile?.about && (
                <p className="text-xs text-slate-500 italic max-w-xl truncate" title={profile.about}>
                  &ldquo;{profile.about}&rdquo;
                </p>
              )}

              {/* Status pills with whitespace-nowrap preventing ugly vertical text breaking */}
              <div className="flex items-center gap-2 flex-wrap pt-1 text-xs">
                {isConnected ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200/80 whitespace-nowrap shadow-2xs">
                    <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                    Meta Cloud API Active
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200 whitespace-nowrap">
                    <span className="h-2 w-2 rounded-full bg-amber-400 shrink-0" />
                    WhatsApp Disconnected
                  </span>
                )}

                {isConnected && syncedAt && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-slate-50 text-slate-600 border border-slate-200/60 whitespace-nowrap shadow-2xs">
                    <svg
                      className="w-3.5 h-3.5 text-slate-400 shrink-0"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                      />
                    </svg>
                    Last synced: {getRelativeTimeString(syncedAt)}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Action Buttons - Fully wrapped and styled so nothing overflows */}
          {isConnected && (
            <div className="flex flex-wrap items-center gap-2 lg:justify-end max-w-full shrink-0">
              <button
                type="button"
                onClick={() => {
                  setDisplayNameModalTab("update");
                  setIsDisplayNameModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200/80 transition-colors cursor-pointer shadow-2xs"
                title="Change WhatsApp Business Display Name"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="w-3.5 h-3.5 text-slate-500 shrink-0"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
                  />
                </svg>
                <span>Edit Name</span>
              </button>

              <button
                type="button"
                onClick={() => setIsPictureModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200/80 transition-colors cursor-pointer shadow-2xs"
                title="Change Profile Picture"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="w-3.5 h-3.5 text-slate-500 shrink-0"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                  />
                </svg>
                <span>Photo</span>
              </button>

              {profile.profilePictureUrl && (
                <button
                  type="button"
                  onClick={() => setIsConfirmRemoveOpen(true)}
                  disabled={isRemovingPicture}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl text-xs font-semibold text-rose-600 bg-rose-50/80 border border-rose-200/80 hover:bg-rose-100/80 transition-colors cursor-pointer disabled:opacity-50 shadow-2xs"
                  title="Remove Profile Picture"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="w-3.5 h-3.5 text-rose-500 shrink-0"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                    />
                  </svg>
                  <span>{isRemovingPicture ? "..." : "Remove"}</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleSync}
                disabled={isSyncing}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 shadow-2xs transition-all cursor-pointer disabled:opacity-50"
                title="Pull latest profile data from Meta servers"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className={`w-3.5 h-3.5 text-slate-500 shrink-0 ${isSyncing ? "animate-spin" : ""}`}
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                  />
                </svg>
                <span>{isSyncing ? "Syncing..." : "Sync"}</span>
              </button>

              <button
                type="button"
                onClick={() => setIsSelectAdAccountModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 shadow-2xs transition-all cursor-pointer"
                title="Select or change connected Meta Ad Account"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="w-3.5 h-3.5 text-emerald-600 shrink-0"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
                </svg>
                <span>Ads</span>
              </button>

              <button
                type="button"
                onClick={() => setIsDisconnectModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl text-xs font-semibold text-rose-600 bg-rose-50 border border-rose-200 hover:bg-rose-100/80 transition-colors cursor-pointer shadow-2xs"
                title="Disconnect WhatsApp & Meta account"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="w-3.5 h-3.5 text-rose-500 shrink-0"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
                <span>Disconnect</span>
              </button>
            </div>
          )}

          {!isConnected && (
            <div className="shrink-0">
              {hasActivePlan ? (
                <ConnectWhatsAppButton
                  hasActivePlan={true}
                  previouslyConnected={Boolean(account?.wabaId || account?.phoneNumberId)}
                />
              ) : (
                <Link
                  href="/plans"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#008069] hover:bg-[#00705c] text-white text-xs font-semibold shadow-xs transition-colors"
                  title="A subscription plan is required to connect WhatsApp"
                >
                  <span>Plan Required</span>
                  <span className="font-bold">&rarr;</span>
                </Link>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Sub-Navigation Tabs: WhatsApp Business Profile vs User Account & Security */}
      <div className="flex items-center gap-2 border-b border-slate-200/90 pb-3">
        <button
          type="button"
          onClick={() => setActiveSubTab("whatsapp")}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeSubTab === "whatsapp"
              ? "bg-[#075e54] text-white shadow-xs"
              : "bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-slate-200/80"
          }`}
        >
          <svg className="w-4 h-4 fill-current shrink-0" viewBox="0 0 24 24">
            <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981z" />
          </svg>
          <span>WhatsApp Business Profile</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab("account")}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeSubTab === "account"
              ? "bg-[#075e54] text-white shadow-xs"
              : "bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-slate-200/80"
          }`}
        >
          <svg
            className="w-4 h-4 shrink-0"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
          </svg>
          <span>User Account & Security</span>
        </button>
      </div>

      {/* ========================================================================= */}
      {/* VIEW 1: WHATSAPP BUSINESS PROFILE TAB                                     */}
      {/* ========================================================================= */}
      {activeSubTab === "whatsapp" && (
        <>
          {/* If Disconnected inside WhatsApp tab */}
          {!isConnected ? (
            <div className="max-w-2xl mx-auto py-8 text-center">
              <div className="rounded-3xl bg-white border border-slate-200/90 shadow-sm p-8 sm:p-12 space-y-6">
                <div className={`mx-auto w-16 h-16 rounded-2xl flex items-center justify-center shadow-xs ${!hasActivePlan ? "bg-rose-50 text-rose-600" : "bg-emerald-50 text-emerald-600"}`}>
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-9 h-9">
                    <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981z" />
                  </svg>
                </div>

                <div className="space-y-2">
                  {!hasActivePlan ? (
                    <>
                      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                        <span className="w-2 h-2 rounded-full bg-rose-500" />
                        <span>Not Connected &bull; Subscription Plan Required</span>
                      </div>
                      <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
                        Subscription Plan Required
                      </h2>
                      <p className="text-sm text-slate-500 max-w-md mx-auto">
                        Can&apos;t access WhatsApp without any subscription plan. Please subscribe to any of our plans to unlock WhatsApp Cloud API connection, verified business profile details, and omnichannel messaging.
                      </p>
                    </>
                  ) : (
                    <>
                      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                        <span className="w-2 h-2 rounded-full bg-amber-500" />
                        <span>WhatsApp Not Connected</span>
                      </div>
                      <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
                        Connect Your WhatsApp Business Account
                      </h2>
                      <p className="text-sm text-slate-500 max-w-md mx-auto">
                        Link your WhatsApp Business profile to view live credentials, update
                        business details, and synchronize changes directly with Meta Cloud API.
                      </p>
                    </>
                  )}
                </div>

                <div className="pt-2 flex justify-center">
                  {!hasActivePlan ? (
                    <Link
                      href="/plans"
                      className="px-6 py-3 rounded-2xl bg-[#008069] hover:bg-[#00705c] text-white text-sm font-bold shadow-md shadow-[#008069]/20 transition-all flex items-center gap-2 cursor-pointer"
                    >
                      <span>Choose a Subscription Plan</span>
                      <span className="font-bold">&rarr;</span>
                    </Link>
                  ) : (
                    <div className="flex flex-wrap items-center justify-center gap-3">
                      <ConnectWhatsAppButton
                        variant="primary"
                        hasActivePlan={true}
                        forceOAuth={true}
                        className="py-3 px-5 text-sm"
                      >
                        <svg className="w-4 h-4 fill-current shrink-0" viewBox="0 0 24 24">
                          <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                        </svg>
                        <span>Connect via Facebook OAuth</span>
                      </ConnectWhatsAppButton>

                      {initialAccount?.wabaId && (
                        <ConnectWhatsAppButton
                          variant="secondary"
                          hasActivePlan={true}
                          previouslyConnected={true}
                          className="py-3 px-4 text-xs font-semibold bg-white !text-slate-700 hover:!bg-slate-100 border border-slate-300"
                        >
                          <span>Quick Restore</span>
                        </ConnectWhatsAppButton>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* Display Name Alerts & Status Notices */}
              {account?.newDisplayName && account?.newNameStatus === "PENDING_REVIEW" && (
                <div className="flex items-center justify-between p-4 rounded-2xl bg-amber-50/90 border border-amber-200 text-amber-900 text-xs shadow-xs">
                  <div className="flex items-center gap-2.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-pulse shrink-0" />
                    <span>
                      Display name update to <strong>&ldquo;{account.newDisplayName}&rdquo;</strong> is currently in review with Meta.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setDisplayNameModalTab("update");
                      setIsDisplayNameModalOpen(true);
                    }}
                    className="font-bold text-amber-800 hover:text-amber-950 underline shrink-0 cursor-pointer ml-4"
                  >
                    Review Details
                  </button>
                </div>
              )}

              {account?.newDisplayName && account?.newNameStatus === "APPROVED" && (
                <div className="flex items-center justify-between p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs shadow-xs">
                  <div className="flex items-center gap-2.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" />
                    <span>
                      Meta approved your new display name <strong>&ldquo;{account.newDisplayName}&rdquo;</strong>! Re-register with your 6-digit PIN within 14 days to activate it.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setDisplayNameModalTab("register");
                      setIsDisplayNameModalOpen(true);
                    }}
                    className="px-3.5 py-1.5 rounded-xl bg-emerald-600 text-white font-semibold hover:bg-emerald-700 transition-colors shrink-0 cursor-pointer ml-4 shadow-xs"
                  >
                    Re-register Phone
                  </button>
                </div>
              )}

              {/* Main Two-Column Layout */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Left Column: Business Profile Form (2 cols wide) */}
                <div className="lg:col-span-2 space-y-6">
                  <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xs overflow-hidden">
                    <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between">
                      <div>
                        <h2 className="text-base font-bold text-slate-900">
                          Business Information
                        </h2>
                        <p className="text-xs text-slate-500">
                          Visible to customers on your WhatsApp Business Profile
                        </p>
                      </div>
                      <span className="text-[11px] font-semibold text-slate-400">
                        Meta Cloud API
                      </span>
                    </div>

                    <form onSubmit={handleSaveProfile} className="p-6 space-y-5">
                      {/* 1. About (139 chars max) */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <label
                            htmlFor="about"
                            className="text-xs font-semibold text-slate-700"
                          >
                            About / Status
                          </label>
                          <span
                            className={`text-[11px] font-mono ${
                              formData.about.length > 139
                                ? "text-red-600 font-bold"
                                : "text-slate-400"
                            }`}
                          >
                            {formData.about.length} / 139
                          </span>
                        </div>
                        <input
                          id="about"
                          type="text"
                          maxLength={139}
                          value={formData.about}
                          onChange={(e) =>
                            setFormData((prev) => ({ ...prev, about: e.target.value }))
                          }
                          placeholder="Hey there! We are using WhatsApp Business."
                          className="w-full px-3.5 py-2.5 rounded-xl text-sm border border-slate-200 bg-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-colors"
                        />
                        {fieldErrors.about && (
                          <p className="text-xs text-red-600 font-medium">
                            {fieldErrors.about}
                          </p>
                        )}
                        <p className="text-[11px] text-slate-400">
                          Brief status line displayed under your business name in chat headers.
                        </p>
                      </div>

                      {/* 2. Description (512 chars max) */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <label
                            htmlFor="description"
                            className="text-xs font-semibold text-slate-700"
                          >
                            Business Description
                          </label>
                          <span
                            className={`text-[11px] font-mono ${
                              formData.description.length > 512
                                ? "text-red-600 font-bold"
                                : "text-slate-400"
                            }`}
                          >
                            {formData.description.length} / 512
                          </span>
                        </div>
                        <textarea
                          id="description"
                          rows={3}
                          maxLength={512}
                          value={formData.description}
                          onChange={(e) =>
                            setFormData((prev) => ({
                              ...prev,
                              description: e.target.value,
                            }))
                          }
                          placeholder="Explain your products, services, operating hours, and mission..."
                          className="w-full px-3.5 py-2.5 rounded-xl text-sm border border-slate-200 bg-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-colors resize-none"
                        />
                        {fieldErrors.description && (
                          <p className="text-xs text-red-600 font-medium">
                            {fieldErrors.description}
                          </p>
                        )}
                      </div>

                      {/* 3. Category / Vertical Dropdown */}
                      <div className="space-y-1.5">
                        <label
                          htmlFor="vertical"
                          className="text-xs font-semibold text-slate-700"
                        >
                          Business Category / Industry
                        </label>
                        <div className="relative">
                          <select
                            id="vertical"
                            value={formData.vertical}
                            onChange={(e) =>
                              setFormData((prev) => ({
                                ...prev,
                                vertical: e.target.value as MetaVertical,
                              }))
                            }
                            className="w-full appearance-none px-3.5 py-2.5 rounded-xl text-sm border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-colors cursor-pointer"
                          >
                            {META_VERTICALS.map((vert) => (
                              <option key={vert} value={vert}>
                                {VERTICAL_LABELS[vert]}
                              </option>
                            ))}
                          </select>
                          <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-slate-400">
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              className="w-4 h-4"
                              viewBox="0 0 20 20"
                              fill="currentColor"
                            >
                              <path
                                fillRule="evenodd"
                                d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
                                clipRule="evenodd"
                              />
                            </svg>
                          </div>
                        </div>
                        {fieldErrors.vertical && (
                          <p className="text-xs text-red-600 font-medium">
                            {fieldErrors.vertical}
                          </p>
                        )}
                      </div>

                      {/* 4. Address (256 chars max) */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <label
                            htmlFor="address"
                            className="text-xs font-semibold text-slate-700"
                          >
                            Physical Address
                          </label>
                          <span
                            className={`text-[11px] font-mono ${
                              formData.address.length > 256
                                ? "text-red-600 font-bold"
                                : "text-slate-400"
                            }`}
                          >
                            {formData.address.length} / 256
                          </span>
                        </div>
                        <input
                          id="address"
                          type="text"
                          maxLength={256}
                          value={formData.address}
                          onChange={(e) =>
                            setFormData((prev) => ({
                              ...prev,
                              address: e.target.value,
                            }))
                          }
                          placeholder="123 Business Boulevard, Suite 400, New York, NY"
                          className="w-full px-3.5 py-2.5 rounded-xl text-sm border border-slate-200 bg-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-colors"
                        />
                        {fieldErrors.address && (
                          <p className="text-xs text-red-600 font-medium">
                            {fieldErrors.address}
                          </p>
                        )}
                      </div>

                      {/* 5. Business Email (128 chars max) */}
                      <div className="space-y-1.5">
                        <label
                          htmlFor="email"
                          className="text-xs font-semibold text-slate-700"
                        >
                          Contact Email
                        </label>
                        <input
                          id="email"
                          type="email"
                          maxLength={128}
                          value={formData.email}
                          onChange={(e) =>
                            setFormData((prev) => ({ ...prev, email: e.target.value }))
                          }
                          placeholder="contact@yourbusiness.com"
                          className="w-full px-3.5 py-2.5 rounded-xl text-sm border border-slate-200 bg-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-colors"
                        />
                        {fieldErrors.email && (
                          <p className="text-xs text-red-600 font-medium">
                            {fieldErrors.email}
                          </p>
                        )}
                      </div>

                      {/* 6. Websites (Up to 2 allowed by Meta) */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-semibold text-slate-700">
                            Websites (Up to 2)
                          </label>
                          {formData.websites.length < 2 && (
                            <button
                              type="button"
                              onClick={handleAddWebsite}
                              className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 cursor-pointer"
                            >
                              + Add Another Website
                            </button>
                          )}
                        </div>

                        {formData.websites.map((url, idx) => (
                          <div key={idx} className="flex items-center gap-2">
                            <div className="relative flex-1">
                              <input
                                type="url"
                                value={url}
                                onChange={(e) =>
                                  handleWebsiteChange(idx, e.target.value)
                                }
                                placeholder="https://www.yourbusiness.com"
                                className="w-full px-3.5 py-2 rounded-xl text-sm border border-slate-200 bg-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-colors"
                              />
                            </div>
                            {formData.websites.length > 1 && (
                              <button
                                type="button"
                                onClick={() => handleRemoveWebsite(idx)}
                                className="p-2 text-slate-400 hover:text-red-500 transition-colors cursor-pointer"
                                title="Remove website"
                              >
                                <svg
                                  xmlns="http://www.w3.org/2000/svg"
                                  className="w-4 h-4"
                                  fill="none"
                                  viewBox="0 0 24 24"
                                  stroke="currentColor"
                                >
                                  <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth="2"
                                    d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                                  />
                                </svg>
                              </button>
                            )}
                          </div>
                        ))}
                        {fieldErrors.websites && (
                          <p className="text-xs text-red-600 font-medium">
                            {fieldErrors.websites}
                          </p>
                        )}
                      </div>

                      {/* Form Action Buttons */}
                      <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
                        <button
                          type="button"
                          onClick={handleReset}
                          disabled={isSaving}
                          className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl transition-colors cursor-pointer"
                        >
                          Reset
                        </button>
                        <button
                          type="submit"
                          disabled={isSaving}
                          className="inline-flex items-center gap-2 px-6 py-2.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 rounded-xl shadow-md shadow-emerald-600/20 transition-all cursor-pointer"
                        >
                          {isSaving ? (
                            <>
                              <svg
                                className="w-3.5 h-3.5 animate-spin text-white"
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
                                />
                                <path
                                  className="opacity-75"
                                  fill="currentColor"
                                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                                />
                              </svg>
                              <span>Saving Changes...</span>
                            </>
                          ) : (
                            <span>Save Changes</span>
                          )}
                        </button>
                      </div>
                    </form>
                  </div>
                </div>

                {/* Right Column: Connection & Account Details (1 col wide) */}
                <div className="space-y-6">
                  {/* Connection Overview Card */}
                  <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xs p-6 space-y-5">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                      <h3 className="text-sm font-bold text-slate-900">
                        Connection Details
                      </h3>
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                        Connected
                      </span>
                    </div>

                    <div className="space-y-3.5">
                      {/* WhatsApp Phone Number */}
                      <div>
                        <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                          WhatsApp Phone Number
                        </span>
                        <div className="flex items-center justify-between mt-1">
                          <p className="text-sm font-bold text-slate-800">
                            {effectivePhoneNumber || "Meta Sandbox Active"}
                          </p>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                            {account?.status || "Active"}
                          </span>
                        </div>
                        {!account?.displayPhoneNumber && (
                          <p className="text-[10px] text-slate-400 mt-0.5">
                            Connected via Meta Phone ID: {account?.phoneNumberId}
                          </p>
                        )}
                      </div>

                      {/* Phone Number ID */}
                      <div>
                        <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                          Phone Number ID
                        </span>
                        <div className="flex items-center justify-between mt-1">
                          <span className="text-xs font-mono text-slate-700 truncate max-w-[200px] bg-slate-50 px-2 py-1 rounded-md border border-slate-100">
                            {account?.phoneNumberId}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              account?.phoneNumberId &&
                              handleCopy(account.phoneNumberId, "phone_id")
                            }
                            className="text-[11px] font-semibold text-emerald-600 hover:text-emerald-700 cursor-pointer"
                          >
                            {hasCopied === "phone_id" ? "Copied!" : "Copy"}
                          </button>
                        </div>
                      </div>

                      {/* WABA ID */}
                      <div>
                        <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                          WhatsApp Business Account (WABA) ID
                        </span>
                        <div className="flex items-center justify-between mt-1">
                          <span className="text-xs font-mono text-slate-700 truncate max-w-[200px] bg-slate-50 px-2 py-1 rounded-md border border-slate-100">
                            {account?.wabaId}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              account?.wabaId && handleCopy(account.wabaId, "waba_id")
                            }
                            className="text-[11px] font-semibold text-emerald-600 hover:text-emerald-700 cursor-pointer"
                          >
                            {hasCopied === "waba_id" ? "Copied!" : "Copy"}
                          </button>
                        </div>
                      </div>

                      {/* Messaging Limit Tier */}
                      <div>
                        <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                          Messaging Limit Tier
                        </span>
                        <div className="mt-1 flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded-md bg-emerald-100/80 text-emerald-800 text-xs font-bold font-mono">
                            {formatMessagingTier(account?.messagingLimitTier).badge}
                          </span>
                          <span className="text-[11px] text-slate-500 font-medium">
                            Quota: {formatMessagingTier(account?.messagingLimitTier).display}
                          </span>
                        </div>
                      </div>

                      {/* Quality Rating */}
                      {account?.qualityRating && (
                        <div>
                          <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                            Quality Rating
                          </span>
                          <div className="mt-1">
                            <span
                              className={`inline-flex px-2 py-0.5 rounded-md text-xs font-bold capitalize ${
                                account.qualityRating.toUpperCase() === "GREEN"
                                  ? "bg-emerald-100 text-emerald-800"
                                  : account.qualityRating.toUpperCase() === "YELLOW"
                                  ? "bg-amber-100 text-amber-800"
                                  : "bg-red-100 text-red-800"
                              }`}
                            >
                              {account.qualityRating.toLowerCase()}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="pt-2 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={handleSync}
                        disabled={isSyncing}
                        className="w-full py-2 px-3 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700 transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                      >
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          className={`w-3.5 h-3.5 text-slate-500 ${isSyncing ? "animate-spin" : ""}`}
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth="2"
                            d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                          />
                        </svg>
                        <span>{isSyncing ? "Syncing..." : "Sync from Meta"}</span>
                      </button>
                    </div>
                  </div>

                  {/* Meta API Info Callout Card */}
                  <div className="rounded-3xl bg-emerald-50/50 border border-emerald-200/60 p-5 space-y-2.5">
                    <div className="flex items-center gap-2 text-emerald-800 font-bold text-xs">
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        className="w-4 h-4 text-emerald-600 shrink-0"
                        viewBox="0 0 20 20"
                        fill="currentColor"
                      >
                        <path
                          fillRule="evenodd"
                          d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z"
                          clipRule="evenodd"
                        />
                      </svg>
                      <span>WhatsApp Business Profile</span>
                    </div>
                    <p className="text-[11px] text-emerald-950/80 leading-relaxed">
                      Edits made here are securely transmitted to WhatsApp Business servers.
                      Once confirmed by Meta, changes appear instantly on your WhatsApp Business presence.
                    </p>
                  </div>
                </div>
              </div>
            </>
          )}
        </>
      )}

      {/* ========================================================================= */}
      {/* VIEW 2: USER ACCOUNT & SECURITY TAB                                       */}
      {/* ========================================================================= */}
      {activeSubTab === "account" && (
        <div className="space-y-6">
          {/* Identity & Workspace Overview Tiles */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200/80 shadow-xs">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Account Role
              </span>
              <p className="text-base font-bold text-slate-900 capitalize mt-1">
                {user?.role || "Business"}
              </p>
              <p className="text-[11px] text-emerald-600 font-medium mt-0.5">Verified Access</p>
            </div>

            <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200/80 shadow-xs">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Active Plan
              </span>
              <p className="text-base font-bold text-slate-900 truncate mt-1">
                {userPlan?.activePlan?.name || "Starter Growth"}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {userPlan?.activePlan?.priceMonthly ? `₹${userPlan.activePlan.priceMonthly}/mo` : "Included"}
              </p>
            </div>

            <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200/80 shadow-xs">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Account Status
              </span>
              <div className="flex items-center gap-1.5 mt-1">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                <p className="text-base font-bold text-slate-900 capitalize">
                  {fullUser?.status || "Active"}
                </p>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">Good Standing</p>
            </div>

            <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200/80 shadow-xs">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Account ID
              </span>
              <div className="flex items-center justify-between mt-1">
                <span className="text-xs font-mono text-slate-700 truncate max-w-[120px]">
                  {user?.id}
                </span>
                <button
                  type="button"
                  onClick={() => user?.id && handleCopy(user.id, "user_id")}
                  className="text-[11px] font-semibold text-emerald-600 hover:text-emerald-700 cursor-pointer"
                >
                  {hasCopied === "user_id" ? "Copied!" : "Copy"}
                </button>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">Workspace Tenant UUID</p>
            </div>
          </div>

          {/* Two Columns: Account Details Form & Password Change Form */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Left Card: Account Profile Form */}
            <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xs p-6 sm:p-7 space-y-5">
              <div>
                <h3 className="text-base font-bold text-slate-900">User Information</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Manage your personal login credentials and notification contact channels.
                </p>
              </div>

              {userSaveMessage && (
                <div
                  className={`p-3 rounded-xl border text-xs font-semibold ${
                    userSaveMessage.type === "success"
                      ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                      : "bg-red-50 border-red-200 text-red-900"
                  }`}
                >
                  {userSaveMessage.text}
                </div>
              )}

              <form onSubmit={handleSaveUserProfile} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700">Username</label>
                  <input
                    type="text"
                    required
                    value={userForm.username}
                    onChange={(e) => setUserForm({ ...userForm, username: e.target.value })}
                    placeholder="Username"
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm border border-slate-200 bg-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-colors"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700">Email Address</label>
                  <input
                    type="email"
                    required
                    value={userForm.email}
                    onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
                    placeholder="email@example.com"
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm border border-slate-200 bg-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-colors"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700">Contact Phone Number</label>
                  <input
                    type="tel"
                    value={userForm.phoneNumber}
                    onChange={(e) => setUserForm({ ...userForm, phoneNumber: e.target.value })}
                    placeholder="+91 98765 43210"
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm border border-slate-200 bg-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-colors"
                  />
                  <p className="text-[11px] text-slate-400">
                    Your personal mobile number for platform notifications and support.
                  </p>
                </div>

                {fullUser?.createdAt && (
                  <div className="pt-2 text-[11px] text-slate-400 space-y-0.5">
                    <p>Member since: {new Date(fullUser.createdAt).toLocaleDateString()}</p>
                    {fullUser.updatedAt && (
                      <p>Last profile update: {new Date(fullUser.updatedAt).toLocaleString()}</p>
                    )}
                  </div>
                )}

                <div className="pt-3 border-t border-slate-100 flex items-center justify-end">
                  <button
                    type="submit"
                    disabled={isSavingUser}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {isSavingUser ? (
                      <>
                        <span className="w-3.5 h-3.5 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                        <span>Saving...</span>
                      </>
                    ) : (
                      <span>Save Profile Changes</span>
                    )}
                  </button>
                </div>
              </form>
            </div>

            {/* Right Card: Password & Security Form */}
            <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xs p-6 sm:p-7 space-y-5">
              <div>
                <h3 className="text-base font-bold text-slate-900">Change Password</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Protect your portal account with a secure, high-entropy password.
                </p>
              </div>

              {passwordMessage && (
                <div
                  className={`p-3 rounded-xl border text-xs font-semibold ${
                    passwordMessage.type === "success"
                      ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                      : "bg-red-50 border-red-200 text-red-900"
                  }`}
                >
                  {passwordMessage.text}
                </div>
              )}

              <form onSubmit={handleSavePassword} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700">Current Password</label>
                  <input
                    type={passwordForm.showPassword ? "text" : "password"}
                    required
                    value={passwordForm.currentPassword}
                    onChange={(e) =>
                      setPasswordForm({ ...passwordForm, currentPassword: e.target.value })
                    }
                    placeholder="••••••••••••"
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm border border-slate-200 bg-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-colors"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700">New Password</label>
                  <input
                    type={passwordForm.showPassword ? "text" : "password"}
                    required
                    minLength={8}
                    value={passwordForm.newPassword}
                    onChange={(e) =>
                      setPasswordForm({ ...passwordForm, newPassword: e.target.value })
                    }
                    placeholder="At least 8 characters"
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm border border-slate-200 bg-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-colors"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700">Confirm New Password</label>
                  <input
                    type={passwordForm.showPassword ? "text" : "password"}
                    required
                    value={passwordForm.confirmPassword}
                    onChange={(e) =>
                      setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })
                    }
                    placeholder="Repeat new password"
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm border border-slate-200 bg-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-colors"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="showUserPassword"
                    checked={passwordForm.showPassword}
                    onChange={(e) =>
                      setPasswordForm({ ...passwordForm, showPassword: e.target.checked })
                    }
                    className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 h-3.5 w-3.5 cursor-pointer"
                  />
                  <label htmlFor="showUserPassword" className="text-xs text-slate-600 cursor-pointer select-none">
                    Show Passwords
                  </label>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-end">
                  <button
                    type="submit"
                    disabled={isSavingPassword}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {isSavingPassword ? (
                      <>
                        <span className="w-3.5 h-3.5 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                        <span>Updating Password...</span>
                      </>
                    ) : (
                      <span>Update Password</span>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>

          {/* Third Card: Opt-Out & Auto-Unsubscribe Management */}
          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xs p-6 sm:p-7 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-2xl bg-amber-50 text-amber-700 border border-amber-200/70 flex items-center justify-center shrink-0">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="w-5 h-5"
                  >
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                    <line x1="9.5" y1="9" x2="14.5" y2="14" />
                    <line x1="14.5" y1="9" x2="9.5" y2="14" />
                  </svg>
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-slate-900">
                      Opt-Out Keywords & Auto-Unsubscribe
                    </h3>
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      Active Protection
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Maintain keywords that immediately unsubscribe customers when received in WhatsApp chats.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleResetKeywords}
                className="text-xs font-semibold text-slate-500 hover:text-slate-800 self-start sm:self-auto px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 transition-colors cursor-pointer"
                title="Reset to recommended standard keywords and professional message"
              >
                Reset Defaults
              </button>
            </div>

            {optOutSaveMessage && (
              <div
                className={`p-3.5 rounded-xl border text-xs font-semibold flex items-center justify-between ${
                  optOutSaveMessage.type === "success"
                    ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                    : "bg-red-50 border-red-200 text-red-900"
                }`}
              >
                <span>{optOutSaveMessage.text}</span>
                <button
                  type="button"
                  onClick={() => setOptOutSaveMessage(null)}
                  className="text-slate-400 hover:text-slate-700 cursor-pointer ml-2"
                >
                  ✕
                </button>
              </div>
            )}

            <form onSubmit={handleSaveOptOutSettings} className="space-y-6">
              {/* 1. Keyword Tags Section */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-700">
                    Configured Opt-Out Keywords ({optOutKeywords.length})
                  </label>
                  <span className="text-[11px] text-slate-400">
                    Case-insensitive • Exact & phrase matching
                  </span>
                </div>

                {/* Active Chips Container */}
                <div className="flex flex-wrap items-center gap-2 p-3 rounded-2xl bg-slate-50/80 border border-slate-200/80 min-h-14">
                  {optOutKeywords.map((kw) => (
                    <span
                      key={kw}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white text-slate-800 text-xs font-bold border border-slate-200 shadow-2xs group"
                    >
                      <span className="font-mono">{kw}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveKeyword(kw)}
                        className="text-slate-400 hover:text-rose-600 rounded-md p-0.5 transition-colors cursor-pointer"
                        title={`Remove keyword "${kw}"`}
                      >
                        ✕
                      </button>
                    </span>
                  ))}

                  {/* Add Keyword inline form */}
                  <div className="flex items-center gap-1.5 ml-1">
                    <input
                      type="text"
                      value={newKeywordInput}
                      onChange={(e) => setNewKeywordInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleAddKeyword();
                        }
                      }}
                      placeholder="Add keyword (e.g. END)"
                      className="px-3 py-1.5 rounded-xl text-xs uppercase font-mono border border-dashed border-slate-300 bg-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                    />
                    <button
                      type="button"
                      onClick={() => handleAddKeyword()}
                      disabled={!newKeywordInput.trim()}
                      className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold disabled:opacity-40 transition-colors cursor-pointer"
                    >
                      + Add
                    </button>
                  </div>
                </div>
              </div>

              {/* 2. Professional Confirmation Message */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-700">
                    Professional Confirmation Message
                  </label>
                  <span className="text-[11px] text-slate-400">
                    {optOutMessage.length} characters
                  </span>
                </div>
                <textarea
                  rows={3}
                  value={optOutMessage}
                  onChange={(e) => setOptOutMessage(e.target.value)}
                  required
                  placeholder="Enter professional opt-out confirmation message..."
                  className="w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm border border-slate-200 bg-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-colors leading-relaxed"
                />
                <div className="flex items-start gap-2 p-3 rounded-xl bg-amber-50/60 border border-amber-100 text-amber-900 text-[11px] leading-relaxed">
                  <svg className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <span>
                    <strong>Compliance Guarantee:</strong> When a user texts any of your opt-out keywords, this friendly message is dispatched, and their contact record is immediately deleted from your database to ensure no team member or broadcast campaign can message them again.
                  </span>
                </div>
              </div>

              {/* Submit button */}
              <div className="pt-3 border-t border-slate-100 flex items-center justify-end">
                <button
                  type="submit"
                  disabled={isSavingOptOut}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isSavingOptOut ? (
                    <>
                      <span className="w-3.5 h-3.5 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                      <span>Saving Settings...</span>
                    </>
                  ) : (
                    <span>Save Opt-Out Settings</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Picture Upload & Management Modal */}
      <WhatsAppProfilePictureModal
        isOpen={isPictureModalOpen}
        currentPictureUrl={profile.profilePictureUrl}
        businessName={account?.verifiedName || user?.username || "WhatsApp Business"}
        onClose={() => setIsPictureModalOpen(false)}
        onSuccess={(newPictureUrl) => {
          setProfile((prev) => ({
            ...prev,
            profilePictureUrl: newPictureUrl || null,
          }));
          setStatusMessage({
            type: "success",
            text: newPictureUrl
              ? "Profile picture updated successfully on Meta!"
              : "Profile picture removed successfully.",
          });
        }}
        onRemoveSuccess={() => {
          setProfile((prev) => ({
            ...prev,
            profilePictureUrl: null,
          }));
          setStatusMessage({
            type: "success",
            text: "WhatsApp profile picture removed successfully.",
          });
        }}
      />

      {/* Remove Picture Confirmation Modal */}
      {isConfirmRemoveOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div
            className="w-full max-w-sm bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200 p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="w-5 h-5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                  />
                </svg>
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Remove Profile Picture?
                </h3>
                <p className="text-xs text-slate-500">
                  WhatsApp Business Account
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed mb-6">
              Are you sure you want to remove your WhatsApp business profile picture?
              Your avatar will be reset to your business initials.
            </p>

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setIsConfirmRemoveOpen(false)}
                disabled={isRemovingPicture}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleRemovePicture}
                disabled={isRemovingPicture}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50 rounded-xl shadow-xs transition-all cursor-pointer"
              >
                {isRemovingPicture ? (
                  <>
                    <svg
                      className="w-3.5 h-3.5 animate-spin text-white"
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
                      />
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                      />
                    </svg>
                    <span>Removing...</span>
                  </>
                ) : (
                  <span>Yes, Remove</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* WhatsApp Display Name & 2FA PIN Modal */}
      <WhatsAppDisplayNameModal
        isOpen={isDisplayNameModalOpen}
        onClose={() => setIsDisplayNameModalOpen(false)}
        account={account}
        defaultTab={displayNameModalTab}
        onSuccess={handleDisplayNameSuccess}
      />

      {/* Select Meta Ad Account Modal */}
      <SelectAdAccountModal
        isOpen={isSelectAdAccountModalOpen}
        onClose={() => setIsSelectAdAccountModalOpen(false)}
        onSelected={(adAccId) => {
          setStatusMessage({
            type: "success",
            text: `Meta Ad Account ${adAccId} connected and saved.`,
          });
          window.location.reload();
        }}
      />

      {/* Disconnect WhatsApp & Meta Account Confirmation Modal */}
      <DisconnectWhatsAppModal
        isOpen={isDisconnectModalOpen}
        onClose={() => setIsDisconnectModalOpen(false)}
        onDisconnected={() => {
          setIsConnected(false);
          setAccount(null);
          setStatusMessage({
            type: "success",
            text: "WhatsApp Business Account disconnected successfully.",
          });
          window.location.reload();
        }}
      />
    </div>
  );
}
