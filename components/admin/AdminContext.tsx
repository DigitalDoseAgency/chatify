"use client";

import React, { createContext, useContext, useState, useMemo, useEffect } from "react";
import { type SessionUser } from "@/lib/auth";
import { type AdminUserDetails } from "@/lib/db/queries/users";
import { useAdminStore } from "@/lib/store/useAdminStore";

export interface AdminMetrics {
  total: number;
  active: number;
  business: number;
  connected: number;
  withMetaAds: number;
  totalContacts: number;
  totalCampaigns: number;
  connectionRate: number;
}

interface AdminContextValue {
  user: SessionUser;
  usersList: AdminUserDetails[];
  setUsersList: React.Dispatch<React.SetStateAction<AdminUserDetails[]>>;
  metrics: AdminMetrics;
  isRefreshing: boolean;
  handleRefresh: () => Promise<void>;
  selectedUser: AdminUserDetails | null;
  setSelectedUser: (user: AdminUserDetails | null) => void;
  toastMessage: { type: "success" | "error"; text: string } | null;
  showToast: (text: string, type?: "success" | "error") => void;
  copiedField: string | null;
  handleCopy: (text: string, label: string) => void;
  deleteUser: (userId: string) => Promise<boolean>;
}

const AdminContext = createContext<AdminContextValue | null>(null);

export function AdminProvider({
  initialUser,
  initialUsers,
  children,
}: {
  initialUser: SessionUser;
  initialUsers: AdminUserDetails[];
  children: React.ReactNode;
}) {
  const { setUser } = useAdminStore();
  const [usersList, setUsersList] = useState<AdminUserDetails[]>(initialUsers);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [selectedUser, setSelectedUser] = useState<AdminUserDetails | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    setUser(initialUser);
  }, [initialUser, setUser]);

  const showToast = (text: string, type: "success" | "error" = "success") => {
    setToastMessage({ type, text });
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleCopy = (text: string, fieldName: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(fieldName);
    showToast(`Copied ${fieldName} to clipboard!`);
    setTimeout(() => setCopiedField(null), 2500);
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      const res = await fetch("/api/admin/users");
      if (!res.ok) throw new Error("Failed to load users");
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setUsersList(json.data);
        showToast("Platform data refreshed successfully.");
      } else {
        throw new Error(json.error || "Invalid response");
      }
    } catch (err) {
      console.error("Refresh error:", err);
      showToast("Failed to refresh platform data.", "error");
    } finally {
      setIsRefreshing(false);
    }
  };

  const deleteUser = async (userId: string): Promise<boolean> => {
    try {
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to delete user account.");
      }
      setUsersList((prev) => prev.filter((u) => u.id !== userId));
      showToast(json.message || "User account and all associated data deleted successfully.");
      return true;
    } catch (err: any) {
      console.error("[Admin deleteUser] Error:", err);
      showToast(err.message || "Failed to delete user account.", "error");
      return false;
    }
  };

  const metrics: AdminMetrics = useMemo(() => {
    const total = usersList.length;
    const active = usersList.filter((u) => u.status === "active").length;
    const business = usersList.filter((u) => u.role === "business").length;
    const connected = usersList.filter((u) => u.isWhatsAppConnected).length;
    const withMetaAds = usersList.filter((u) => u.hasMetaAdsToken || u.adAccountId).length;
    const totalContacts = usersList.reduce((sum, u) => sum + (u.totalContacts || 0), 0);
    const totalCampaigns = usersList.reduce((sum, u) => sum + (u.totalCampaigns || 0), 0);
    const connectionRate = total > 0 ? Math.round((connected / total) * 100) : 0;

    return {
      total,
      active,
      business,
      connected,
      withMetaAds,
      totalContacts,
      totalCampaigns,
      connectionRate,
    };
  }, [usersList]);

  return (
    <AdminContext.Provider
      value={{
        user: initialUser,
        usersList,
        setUsersList,
        metrics,
        isRefreshing,
        handleRefresh,
        selectedUser,
        setSelectedUser,
        toastMessage,
        showToast,
        copiedField,
        handleCopy,
        deleteUser,
      }}
    >
      {children}
    </AdminContext.Provider>
  );
}

export function useAdmin() {
  const ctx = useContext(AdminContext);
  if (!ctx) {
    throw new Error("useAdmin must be used within an AdminProvider");
  }
  return ctx;
}
