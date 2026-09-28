"use client";

import React, { useState, useMemo, useEffect, useRef, useTransition, useCallback } from "react";
import Link from "next/link";
import { type Contact } from "@/lib/db/schema";
import {
  deleteContactAction,
  bulkDeleteContactsAction,
} from "@/app/(dashboard)/contacts/actions";
import { useSocket } from "@/hooks/useSocket";
import ContactFormModal from "./ContactFormModal";
import CsvImportModal from "./CsvImportModal";
import ContactDetailsDrawer from "./ContactDetailsDrawer";

export interface ContactsClientProps {
  initialContacts: Contact[];
  initialPagination?: {
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
  };
  initialCategories?: string[];
  userId?: string;
}

export default function ContactsClient({
  initialContacts,
  initialPagination = { total: initialContacts.length, page: 1, pageSize: 20, totalPages: 1 },
  initialCategories = [],
  userId,
}: ContactsClientProps) {
  const [contactsList, setContactsList] = useState<Contact[]>(initialContacts);
  const [pagination, setPagination] = useState(initialPagination);
  const [isLoading, setIsLoading] = useState(false);

  // Filter & Search states
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [sortField, setSortField] = useState<string>("createdAt");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");

  // Selection state
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Modal & Drawer states
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingContact, setEditingContact] = useState<Contact | null>(null);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [selectedContactForDrawer, setSelectedContactForDrawer] = useState<Contact | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Notification Toast state
  const [toastMessage, setToastMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [isPending, startTransition] = useTransition();

  const showToast = useCallback((text: string, type: "success" | "error" = "success") => {
    setToastMessage({ type, text });
    setTimeout(() => setToastMessage(null), 4000);
  }, []);

  // Debounce search input (350ms)
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Fetch paginated data from /api/contacts
  const fetchContacts = useCallback(
    async (
      page: number = pagination.page,
      search: string = debouncedSearch,
      cat: string = selectedCategory,
      sField: string = sortField,
      sOrder: "asc" | "desc" = sortOrder
    ) => {
      setIsLoading(true);
      try {
        const params = new URLSearchParams();
        params.set("page", String(page));
        params.set("pageSize", String(pagination.pageSize));
        if (search.trim()) params.set("search", search.trim());
        if (cat !== "all") params.set("category", cat);
        params.set("sortField", sField);
        params.set("sortOrder", sOrder);

        const res = await fetch(`/api/contacts?${params.toString()}`);
        if (!res.ok) {
          const errData = await res.json().catch(() => null);
          const errorMsg = errData?.error?.message || "Failed to load contacts.";
          console.error("fetchContacts API error:", res.status, errData);
          showToast(errorMsg, "error");
          return;
        }
        const json = await res.json();

        if (json.success) {
          setContactsList(json.data);
          setPagination(json.pagination);
        }
      } catch (err) {
        console.error("fetchContacts error:", err);
        showToast("Failed to refresh contacts.", "error");
      } finally {
        setIsLoading(false);
      }
    },
    [pagination.page, pagination.pageSize, debouncedSearch, selectedCategory, sortField, sortOrder, showToast]
  );

  // Trigger fetch when filters, debounced search, or sort change
  const isFirstMount = useRef(true);
  useEffect(() => {
    if (isFirstMount.current) {
      isFirstMount.current = false;
      return;
    }
    fetchContacts(1, debouncedSearch, selectedCategory, sortField, sortOrder);
  }, [debouncedSearch, selectedCategory, sortField, sortOrder]);

  // Real-time Socket.IO Integration
  useSocket({
    userId,
    onContactCreated: (newContact: Contact) => {
      setContactsList((prev) => {
        if (prev.some((c) => c.id === newContact.id)) return prev;
        return [newContact, ...prev.slice(0, pagination.pageSize - 1)];
      });
      setPagination((p) => ({ ...p, total: p.total + 1 }));
    },
    onContactUpdated: (updated: Contact) => {
      setContactsList((prev) =>
        prev.map((c) => (c.id === updated.id ? updated : c))
      );
      if (selectedContactForDrawer?.id === updated.id) {
        setSelectedContactForDrawer(updated);
      }
    },
    onContactDeleted: ({ id }: { id: string }) => {
      setContactsList((prev) => prev.filter((c) => c.id !== id));
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      setPagination((p) => ({ ...p, total: Math.max(0, p.total - 1) }));
      if (selectedContactForDrawer?.id === id) {
        setSelectedContactForDrawer(null);
      }
    },
  });

  // Extract unique categories for filter pills
  const categories = useMemo(() => {
    const cats = new Set<string>(initialCategories);
    contactsList.forEach((c) => {
      if (c.category && c.category.trim()) {
        cats.add(c.category.trim());
      }
    });
    return Array.from(cats);
  }, [contactsList, initialCategories]);

  // Checkbox handlers
  const isAllSelected =
    contactsList.length > 0 &&
    contactsList.every((c) => selectedIds.has(c.id));

  const handleToggleSelectAll = () => {
    if (isAllSelected) {
      setSelectedIds(new Set());
    } else {
      const newSelected = new Set(selectedIds);
      contactsList.forEach((c) => newSelected.add(c.id));
      setSelectedIds(newSelected);
    }
  };

  const handleToggleRow = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const newSelected = new Set(selectedIds);
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    setSelectedIds(newSelected);
  };

  // Single Delete
  const handleDeleteContact = (contact: Contact) => {
    if (
      !window.confirm(
        `Are you sure you want to delete ${contact.name ? contact.name : contact.phoneNumber}?`
      )
    ) {
      return;
    }

    setDeletingId(contact.id);
    startTransition(async () => {
      const res = await deleteContactAction(contact.id);
      setDeletingId(null);
      if (!res.success) {
        showToast(res.error || "Failed to delete contact.", "error");
      } else {
        setContactsList((prev) => prev.filter((c) => c.id !== contact.id));
        setSelectedIds((prev) => {
          const next = new Set(prev);
          next.delete(contact.id);
          return next;
        });
        setPagination((p) => ({ ...p, total: Math.max(0, p.total - 1) }));
        if (selectedContactForDrawer?.id === contact.id) {
          setSelectedContactForDrawer(null);
        }
        showToast("Contact deleted.");
      }
    });
  };

  // Bulk Delete
  const handleBulkDelete = () => {
    const ids = Array.from(selectedIds);
    if (!ids.length) return;

    if (
      !window.confirm(
        `Are you sure you want to delete ${ids.length} selected contact${ids.length === 1 ? "" : "s"}?`
      )
    ) {
      return;
    }

    startTransition(async () => {
      const res = await bulkDeleteContactsAction(ids);
      if (!res.success) {
        showToast(res.error || "Failed to bulk delete.", "error");
      } else {
        setContactsList((prev) => prev.filter((c) => !selectedIds.has(c.id)));
        setSelectedIds(new Set());
        setPagination((p) => ({
          ...p,
          total: Math.max(0, p.total - ids.length),
        }));
        showToast(`${res.data?.count || ids.length} contacts deleted.`);
      }
    });
  };

  // Export CSV
  const handleExportCsv = () => {
    window.location.href = "/api/contacts/export";
    showToast("Contacts export downloaded.");
  };

  const handleModalSuccess = (contact: Contact) => {
    setContactsList((prev) => {
      const exists = prev.some((c) => c.id === contact.id);
      if (exists) {
        return prev.map((c) => (c.id === contact.id ? contact : c));
      }
      return [contact, ...prev];
    });
    showToast(editingContact ? "Contact updated." : "Contact added.");
  };

  const handleImportSuccess = () => {
    fetchContacts(1);
    showToast("Contacts imported successfully.");
  };

  // Avatar helper
  const getInitials = (name?: string | null, phone?: string) => {
    if (name && name.trim()) {
      const parts = name.trim().split(/\s+/);
      if (parts.length >= 2) {
        return (parts[0][0] + parts[1][0]).toUpperCase();
      }
      return name.slice(0, 2).toUpperCase();
    }
    return phone ? phone.slice(-2) : "C";
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Toast Notification */}
      {toastMessage && (
        <div
          className={`fixed bottom-6 right-6 z-50 flex items-center gap-2.5 px-4 py-3 rounded-2xl shadow-xl border text-xs font-semibold animate-in slide-in-from-bottom-3 duration-200 ${
            toastMessage.type === "success"
              ? "bg-emerald-900 text-white border-emerald-800"
              : "bg-red-900 text-white border-red-800"
          }`}
        >
          {toastMessage.type === "success" ? (
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 20 20"
              fill="currentColor"
              className="w-4 h-4 text-emerald-400 shrink-0"
            >
              <path
                fillRule="evenodd"
                d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.857-9.809a.75.75 0 00-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 10-1.06 1.061l2.5 2.5a.75.75 0 001.137-.089l4-5.5z"
                clipRule="evenodd"
              />
            </svg>
          ) : (
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 20 20"
              fill="currentColor"
              className="w-4 h-4 text-red-400 shrink-0"
            >
              <path
                fillRule="evenodd"
                d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-8-5a.75.75 0 01.75.75v4.5a.75.75 0 01-1.5 0v-4.5A.75.75 0 0110 5zm0 10a1 1 0 100-2 1 1 0 000 2z"
                clipRule="evenodd"
              />
            </svg>
          )}
          <span>{toastMessage.text}</span>
        </div>
      )}

      {/* Main Content Card */}
      <div className="rounded-3xl bg-white border border-slate-200/90 shadow-[0_10px_30px_-10px_rgba(0,0,0,0.05)] overflow-hidden">
        {/* Header Bar */}
        <div className="p-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-lg 2xl:text-xl font-bold text-slate-900">
                Audience Contacts
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-xs 2xl:text-sm font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                {pagination.total} Total
              </span>
            </div>
            <p className="text-xs 2xl:text-sm text-slate-500 mt-1">
              Search, filter, manage customer phone numbers, and launch WhatsApp conversations
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
            {/* Export CSV */}
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs 2xl:text-sm font-semibold transition-all shadow-xs cursor-pointer"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 20 20"
                fill="currentColor"
                className="w-3.5 h-3.5 text-slate-500"
              >
                <path d="M10.75 2.75a.75.75 0 00-1.5 0v8.614L6.295 8.235a.75.75 0 10-1.09 1.03l4.25 4.5a.75.75 0 001.09 0l4.25-4.5a.75.75 0 00-1.09-1.03l-2.955 3.129V2.75z" />
                <path d="M3.5 12.75a.75.75 0 00-1.5 0v2.5A2.75 2.75 0 004.75 18h10.5A2.75 2.75 0 0018 15.25v-2.5a.75.75 0 00-1.5 0v2.5c0 .69-.56 1.25-1.25 1.25H4.75c-.69 0-1.25-.56-1.25-1.25v-2.5z" />
              </svg>
              <span>Export CSV</span>
            </button>

            {/* Import CSV */}
            <button
              type="button"
              onClick={() => setIsImportModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs 2xl:text-sm font-semibold transition-all shadow-xs cursor-pointer"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 20 20"
                fill="currentColor"
                className="w-3.5 h-3.5 text-slate-500"
              >
                <path d="M9.25 13.25a.75.75 0 001.5 0V4.636l2.955 3.129a.75.75 0 001.09-1.03l-4.25-4.5a.75.75 0 00-1.09 0l-4.25 4.5a.75.75 0 101.09 1.03L9.25 4.636v8.614z" />
                <path d="M3.5 12.75a.75.75 0 00-1.5 0v2.5A2.75 2.75 0 004.75 18h10.5A2.75 2.75 0 0018 15.25v-2.5a.75.75 0 00-1.5 0v2.5c0 .69-.56 1.25-1.25 1.25H4.75c-.69 0-1.25-.56-1.25-1.25v-2.5z" />
              </svg>
              <span>Import CSV</span>
            </button>

            {/* Add Contact Button */}
            <button
              type="button"
              onClick={() => {
                setEditingContact(null);
                setIsFormModalOpen(true);
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-[#075e54] hover:bg-[#064e46] text-white font-semibold px-4 py-2 text-xs shadow-xs transition-all cursor-pointer"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 20 20"
                fill="currentColor"
                className="w-4 h-4"
              >
                <path d="M10.75 4.75a.75.75 0 00-1.5 0v4.5h-4.5a.75.75 0 000 1.5h4.5v4.5a.75.75 0 001.5 0v-4.5h4.5a.75.75 0 000-1.5h-4.5v-4.5z" />
              </svg>
              <span>Add Contact</span>
            </button>
          </div>
        </div>

        {/* Search, Filter Pills & Bulk Action Bar */}
        <div className="p-6 bg-slate-50/40 border-b border-slate-100 space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            {/* Search Input (Debounced) */}
            <div className="relative flex-1">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 20 20"
                fill="currentColor"
                className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              >
                <path
                  fillRule="evenodd"
                  d="M9 3.5a5.5 5.5 0 100 11 5.5 5.5 0 000-11zM2 9a7 7 0 1112.452 4.391l3.328 3.329a.75.75 0 11-1.06 1.06l-3.329-3.328A7 7 0 012 9z"
                  clipRule="evenodd"
                />
              </svg>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by name, phone, company, location..."
                className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-white border border-slate-200 text-xs 2xl:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/5 focus:border-slate-400 transition-all"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs 2xl:text-sm p-1 cursor-pointer"
                >
                  ✕
                </button>
              )}
            </div>

            {/* Category Filter Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
              <button
                type="button"
                onClick={() => setSelectedCategory("all")}
                className={`px-3 py-2 rounded-xl text-xs 2xl:text-sm font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  selectedCategory === "all"
                    ? "bg-[#075e54] text-white shadow-xs font-semibold"
                    : "bg-white border border-slate-200/80 hover:bg-emerald-50/50 text-slate-600 hover:text-emerald-950"
                }`}
              >
                All Categories
              </button>

              {categories.map((cat) => {
                const isSelected = selectedCategory.toLowerCase() === cat.toLowerCase();
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                      isSelected
                        ? "bg-[#075e54] text-white shadow-xs font-semibold"
                        : "bg-white border border-slate-200/80 hover:bg-emerald-50/50 text-slate-600 hover:text-emerald-950"
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bulk Selection Bar */}
          {selectedIds.size > 0 && (
            <div className="flex items-center justify-between p-3 rounded-2xl bg-emerald-50 border border-emerald-200 animate-in fade-in duration-150">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-900">
                <span className="flex h-2 w-2 rounded-full bg-emerald-600" />
                <span>
                  {selectedIds.size} contact{selectedIds.size === 1 ? "" : "s"} selected
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedIds(new Set())}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-emerald-100/60 transition-colors cursor-pointer"
                >
                  Deselect
                </button>
                <button
                  type="button"
                  onClick={handleBulkDelete}
                  disabled={isPending}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 20 20"
                    fill="currentColor"
                    className="w-3.5 h-3.5"
                  >
                    <path
                      fillRule="evenodd"
                      d="M8.75 1A2.75 2.75 0 006 3.75v.443c-.795.077-1.584.176-2.365.298a.75.75 0 10.23 1.482l.149-.022.841 10.518A2.75 2.75 0 007.596 19h4.807a2.75 2.75 0 002.742-2.53l.841-10.52.149.023a.75.75 0 00.23-1.482A41.03 41.03 0 0014 4.193V3.75A2.75 2.75 0 0011.25 1h-2.5zM10 4c.84 0 1.673.025 2.5.075V3.75c0-.69-.56-1.25-1.25-1.25h-2.5c-.69 0-1.25.56-1.25 1.25v.325C8.327 4.025 9.16 4 10 4zM8.58 7.72a.75.75 0 00-1.5.06l.3 7.5a.75.75 0 101.5-.06l-.3-7.5zm4.34.06a.75.75 0 10-1.5-.06l-.3 7.5a.75.75 0 101.5.06l.3-7.5z"
                      clipRule="evenodd"
                    />
                  </svg>
                  <span>Delete Selected</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Contacts Data Table */}
        {isLoading ? (
          <div className="p-12 text-center text-xs text-slate-400">
            <div className="inline-block animate-spin h-6 w-6 border-2 border-emerald-600 border-t-transparent rounded-full mb-3" />
            <p>Loading audience contacts...</p>
          </div>
        ) : contactsList.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs 2xl:text-sm">
              <thead className="bg-slate-50/80 text-slate-500 font-semibold border-b border-slate-100 text-xs 2xl:text-sm">
                <tr>
                  <th className="py-3.5 pl-6 pr-3 w-10">
                    <input
                      type="checkbox"
                      checked={isAllSelected}
                      onChange={handleToggleSelectAll}
                      className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 h-4 w-4 cursor-pointer"
                    />
                  </th>
                  <th
                    className="py-3.5 px-3 cursor-pointer hover:text-slate-800"
                    onClick={() => {
                      setSortField("name");
                      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
                    }}
                  >
                    <div className="flex items-center gap-1">
                      <span>Contact</span>
                      {sortField === "name" && (
                        <span>{sortOrder === "asc" ? "↑" : "↓"}</span>
                      )}
                    </div>
                  </th>
                  <th className="py-3.5 px-3">Category</th>
                  <th className="py-3.5 px-3">Company & Location</th>
                  <th
                    className="py-3.5 px-3 cursor-pointer hover:text-slate-800"
                    onClick={() => {
                      setSortField("createdAt");
                      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
                    }}
                  >
                    <div className="flex items-center gap-1">
                      <span>Date Added</span>
                      {sortField === "createdAt" && (
                        <span>{sortOrder === "asc" ? "↑" : "↓"}</span>
                      )}
                    </div>
                  </th>
                  <th className="py-3.5 pr-6 pl-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                {contactsList.map((contact) => {
                  const isSelected = selectedIds.has(contact.id);
                  const isRowDeleting = deletingId === contact.id;

                  return (
                    <tr
                      key={contact.id}
                      onClick={() => setSelectedContactForDrawer(contact)}
                      className={`hover:bg-slate-50/70 transition-colors cursor-pointer ${
                        isSelected ? "bg-emerald-50/30" : ""
                      } ${isRowDeleting ? "opacity-40" : ""}`}
                    >
                      {/* Checkbox */}
                      <td
                        className="py-3.5 pl-6 pr-3"
                        onClick={(e) => handleToggleRow(contact.id, e)}
                      >
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => {}}
                          className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 h-4 w-4 cursor-pointer"
                        />
                      </td>

                      {/* Contact: Avatar + Name + Phone */}
                      <td className="py-3.5 px-3">
                        <div className="flex items-center gap-3">
                          <div className="h-8 w-8 2xl:h-9 2xl:w-9 rounded-xl bg-gradient-to-br from-emerald-500/15 to-teal-600/15 text-emerald-700 font-bold flex items-center justify-center text-xs 2xl:text-sm shrink-0">
                            {getInitials(contact.name, contact.phoneNumber)}
                          </div>
                          <div>
                            <div className="font-semibold text-slate-900 text-xs 2xl:text-sm">
                              {contact.name || "Unnamed Contact"}
                            </div>
                            <div className="font-mono text-[11px] 2xl:text-xs text-slate-500 mt-0.5">
                              {contact.phoneNumber}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Category Tag */}
                      <td className="py-3.5 px-3">
                        {contact.category ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] 2xl:text-xs font-semibold bg-slate-100 text-slate-700">
                            {contact.category}
                          </span>
                        ) : (
                          <span className="text-slate-400 text-[11px] 2xl:text-xs">—</span>
                        )}
                      </td>

                      {/* Company & Location */}
                      <td className="py-3.5 px-3 text-slate-600">
                        {contact.company || contact.location ? (
                          <div>
                            <div className="font-medium text-slate-800 text-xs 2xl:text-sm">
                              {contact.company || "—"}
                            </div>
                            {contact.location && (
                              <div className="text-[11px] 2xl:text-xs text-slate-400">
                                {contact.location}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400 text-xs 2xl:text-sm">—</span>
                        )}
                      </td>

                      {/* Created Date */}
                      <td className="py-3.5 px-3 text-slate-500 text-[11px] 2xl:text-xs">
                        {contact.createdAt
                          ? new Date(contact.createdAt).toLocaleDateString(
                              undefined,
                              {
                                month: "short",
                                day: "numeric",
                                year: "numeric",
                              }
                            )
                          : "—"}
                      </td>

                      {/* Actions */}
                      <td
                        className="py-3.5 pr-6 pl-3 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center justify-end gap-1">
                          {/* Chat Shortcut */}
                          <Link
                            href={`/live-chats?phone=${encodeURIComponent(
                              contact.phoneNumber
                            )}`}
                            title="Open Chat"
                            className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 transition-colors"
                          >
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              viewBox="0 0 24 24"
                              fill="currentColor"
                              className="w-3.5 h-3.5"
                            >
                              <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981z" />
                            </svg>
                          </Link>

                          {/* Edit Contact */}
                          <button
                            type="button"
                            onClick={() => {
                              setEditingContact(contact);
                              setIsFormModalOpen(true);
                            }}
                            title="Edit Contact"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 transition-colors cursor-pointer"
                          >
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              viewBox="0 0 20 20"
                              fill="currentColor"
                              className="w-3.5 h-3.5"
                            >
                              <path d="M5.433 13.917l1.262-3.155A4 4 0 017.58 9.42l6.92-6.918a2.121 2.121 0 013 3l-6.92 6.918c-.383.383-.84.685-1.343.886l-3.154 1.262a.5.5 0 01-.65-.65z" />
                              <path d="M3.5 5.75c0-.69.56-1.25 1.25-1.25H10A.75.75 0 0010 3H4.75A2.75 2.75 0 002 5.75v9.5A2.75 2.75 0 004.75 18h9.5A2.75 2.75 0 0017 15.25V10a.75.75 0 00-1.5 0v5.25c0 .69-.56 1.25-1.25 1.25h-9.5c-.69 0-1.25-.56-1.25-1.25v-9.5z" />
                            </svg>
                          </button>

                          {/* Delete Contact */}
                          <button
                            type="button"
                            onClick={() => handleDeleteContact(contact)}
                            title="Delete Contact"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                          >
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              viewBox="0 0 20 20"
                              fill="currentColor"
                              className="w-3.5 h-3.5"
                            >
                              <path
                                fillRule="evenodd"
                                d="M8.75 1A2.75 2.75 0 006 3.75v.443c-.795.077-1.584.176-2.365.298a.75.75 0 10.23 1.482l.149-.022.841 10.518A2.75 2.75 0 007.596 19h4.807a2.75 2.75 0 002.742-2.53l.841-10.52.149.023a.75.75 0 00.23-1.482A41.03 41.03 0 0014 4.193V3.75A2.75 2.75 0 0011.25 1h-2.5zM10 4c.84 0 1.673.025 2.5.075V3.75c0-.69-.56-1.25-1.25-1.25h-2.5c-.69 0-1.25.56-1.25 1.25v.325C8.327 4.025 9.16 4 10 4zM8.58 7.72a.75.75 0 00-1.5.06l.3 7.5a.75.75 0 101.5-.06l-.3-7.5zm4.34.06a.75.75 0 10-1.5-.06l-.3 7.5a.75.75 0 101.5.06l.3-7.5z"
                                clipRule="evenodd"
                              />
                            </svg>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {/* Pagination Controls */}
            <div className="p-4 border-t border-slate-100 flex items-center justify-between text-xs 2xl:text-sm text-slate-500 bg-slate-50/40">
              <div>
                Showing{" "}
                <span className="font-semibold text-slate-800">
                  {Math.min(
                    pagination.total,
                    (pagination.page - 1) * pagination.pageSize + 1
                  )}
                </span>{" "}
                to{" "}
                <span className="font-semibold text-slate-800">
                  {Math.min(
                    pagination.total,
                    pagination.page * pagination.pageSize
                  )}
                </span>{" "}
                of{" "}
                <span className="font-semibold text-slate-800">
                  {pagination.total}
                </span>{" "}
                contacts
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={pagination.page <= 1 || isLoading}
                  onClick={() => fetchContacts(pagination.page - 1)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors font-medium text-slate-700 text-xs 2xl:text-sm cursor-pointer"
                >
                  Previous
                </button>

                <span className="px-3 py-1.5 font-semibold text-slate-700 text-xs 2xl:text-sm">
                  Page {pagination.page} of {pagination.totalPages}
                </span>

                <button
                  type="button"
                  disabled={
                    pagination.page >= pagination.totalPages || isLoading
                  }
                  onClick={() => fetchContacts(pagination.page + 1)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors font-medium text-slate-700 text-xs 2xl:text-sm cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* Empty Search or Zero Contacts State */
          <div className="p-12 text-center">
            <div className="h-12 w-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-3">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="w-6 h-6"
              >
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                <path d="M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
            </div>
            <h3 className="text-sm font-bold text-slate-800">
              {searchQuery || selectedCategory !== "all"
                ? "No matching contacts found"
                : "No contacts in list"}
            </h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1">
              {searchQuery || selectedCategory !== "all"
                ? "Try adjusting your search terms or filter criteria."
                : "Add your customer contact phone numbers or import a CSV file to begin sending WhatsApp campaigns."}
            </p>
            <div className="mt-4 flex items-center justify-center gap-2.5">
              {searchQuery || selectedCategory !== "all" ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setSelectedCategory("all");
                  }}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-all cursor-pointer"
                >
                  Clear Filters
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setIsImportModalOpen(true)}
                    className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-all shadow-xs cursor-pointer"
                  >
                    Import CSV
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingContact(null);
                      setIsFormModalOpen(true);
                    }}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md shadow-emerald-600/20 transition-all cursor-pointer"
                  >
                    + Add First Contact
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Add / Edit Contact Modal */}
      <ContactFormModal
        isOpen={isFormModalOpen}
        onClose={() => {
          setIsFormModalOpen(false);
          setEditingContact(null);
        }}
        contact={editingContact}
        onSuccess={handleModalSuccess}
      />

      {/* Import CSV Modal */}
      <CsvImportModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        onSuccess={handleImportSuccess}
      />

      {/* Contact Details Drawer */}
      <ContactDetailsDrawer
        isOpen={Boolean(selectedContactForDrawer)}
        contact={selectedContactForDrawer}
        onClose={() => setSelectedContactForDrawer(null)}
        onEdit={(contactToEdit) => {
          setSelectedContactForDrawer(null);
          setEditingContact(contactToEdit);
          setIsFormModalOpen(true);
        }}
        onDelete={(contactToDelete) => {
          setSelectedContactForDrawer(null);
          handleDeleteContact(contactToDelete);
        }}
      />
    </div>
  );
}
