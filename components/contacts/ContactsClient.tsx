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
import DeleteContactModal from "./DeleteContactModal";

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
  const [deleteModalState, setDeleteModalState] = useState<{
    isOpen: boolean;
    contact?: Contact | null;
    isBulk?: boolean;
  }>({ isOpen: false });
  const [isDeleting, setIsDeleting] = useState(false);

  // Notification Toast state
  const [toastMessage, setToastMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [isPending, startTransition] = useTransition();

  const showToast = useCallback((text: string, type: "success" | "error" = "success") => {
    setToastMessage({ type, text });
    setTimeout(() => setToastMessage(null), 3500);
  }, []);

  // Debounce search input (300ms)
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
    }, 300);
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
    setDeleteModalState({ isOpen: true, contact, isBulk: false });
  };

  // Bulk Delete
  const handleBulkDelete = () => {
    if (!selectedIds.size) return;
    setDeleteModalState({ isOpen: true, isBulk: true });
  };

  const handleConfirmDelete = () => {
    if (deleteModalState.isBulk) {
      const ids = Array.from(selectedIds);
      if (!ids.length) return;
      setIsDeleting(true);
      startTransition(async () => {
        const res = await bulkDeleteContactsAction(ids);
        setIsDeleting(false);
        setDeleteModalState({ isOpen: false });
        if (!res.success) {
          showToast(res.error || "Failed to bulk delete.", "error");
        } else {
          setContactsList((prev) => prev.filter((c) => !selectedIds.has(c.id)));
          setSelectedIds(new Set());
          setPagination((p) => ({
            ...p,
            total: Math.max(0, p.total - ids.length),
          }));
          showToast(`${res.data?.count || ids.length} contacts removed.`);
        }
      });
    } else if (deleteModalState.contact) {
      const contact = deleteModalState.contact;
      setIsDeleting(true);
      setDeletingId(contact.id);
      startTransition(async () => {
        const res = await deleteContactAction(contact.id);
        setIsDeleting(false);
        setDeletingId(null);
        setDeleteModalState({ isOpen: false });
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
          showToast("Contact deleted successfully.");
        }
      });
    }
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
    showToast(editingContact ? "Contact updated successfully." : "Contact created successfully.");
  };

  const handleImportSuccess = () => {
    fetchContacts(1);
    showToast("Contacts imported successfully.");
  };

  // Avatar initials helper
  const getInitials = (name?: string | null, phone?: string) => {
    if (name && name.trim()) {
      const parts = name.trim().split(/\s+/);
      if (parts.length >= 2) {
        return (parts[0][0] + parts[1][0]).toUpperCase();
      }
      return name.slice(0, 2).toUpperCase();
    }
    return phone ? phone.replace(/[^0-9]/g, "").slice(-2) : "C";
  };

  return (
    <div className="space-y-5">
      {/* Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-6 right-6 z-50 flex items-center gap-2.5 px-4 py-2.5 rounded-lg shadow-lg border text-xs font-medium animate-in fade-in slide-in-from-bottom-2 duration-200 ${
            toastMessage.type === "success"
              ? "bg-[#075e54] text-white border-[#064e46]"
              : "bg-red-900 text-white border-red-800"
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full shrink-0 ${
              toastMessage.type === "success" ? "bg-emerald-300" : "bg-red-300"
            }`}
          />
          <span>{toastMessage.text}</span>
        </div>
      )}

      {/* Top Header & Quick Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-1">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
              Contacts
            </h1>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
              {pagination.total} total
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Audience directory, customer segmentation, and WhatsApp broadcast management
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
          {/* Export CSV */}
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-emerald-50/50 hover:text-emerald-900 hover:border-emerald-300 text-slate-700 text-xs font-medium transition-colors shadow-2xs cursor-pointer"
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
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-emerald-50/50 hover:text-emerald-900 hover:border-emerald-300 text-slate-700 text-xs font-medium transition-colors shadow-2xs cursor-pointer"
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

          {/* Add Contact Button (Signature WhatsApp Green) */}
          <button
            type="button"
            onClick={() => {
              setEditingContact(null);
              setIsFormModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#075e54] hover:bg-[#064e46] text-white font-medium px-3.5 py-2 text-xs shadow-xs transition-colors cursor-pointer"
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

      {/* Minimalist KPI Overview Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-2xs">
          <div className="text-[11px] font-semibold text-emerald-800 uppercase tracking-wider flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
            Total Directory
          </div>
          <div className="text-xl font-bold tracking-tight text-slate-900 mt-1">
            {pagination.total.toLocaleString()}
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Registered customer phone numbers
          </p>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-2xs">
          <div className="text-[11px] font-semibold text-emerald-800 uppercase tracking-wider flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
            Active Segments
          </div>
          <div className="text-xl font-bold tracking-tight text-slate-900 mt-1">
            {categories.length}
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Tag categories for targeted campaigns
          </p>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-2xs">
          <div className="text-[11px] font-semibold text-emerald-800 uppercase tracking-wider flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
            Current View
          </div>
          <div className="text-xl font-bold tracking-tight text-slate-900 mt-1">
            {contactsList.length}{" "}
            <span className="text-xs font-normal text-slate-500">
              of {pagination.total}
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {selectedCategory === "all" ? "All categories" : `Filtered: ${selectedCategory}`}
          </p>
        </div>
      </div>

      {/* Main Table Card */}
      <div className="rounded-xl bg-white border border-slate-200/80 shadow-2xs overflow-hidden">
        {/* Search, Filter Tabs & Bulk Bar */}
        <div className="p-4 border-b border-slate-100 space-y-3">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            {/* Search Input */}
            <div className="relative flex-1 max-w-md">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 20 20"
                fill="currentColor"
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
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
                placeholder="Search name, phone, company, location..."
                className="w-full pl-9 pr-8 py-2 rounded-lg bg-slate-50/70 border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs p-1 cursor-pointer"
                  aria-label="Clear search"
                >
                  ✕
                </button>
              )}
            </div>

            {/* Category Filter Chips */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0 scrollbar-none">
              <button
                type="button"
                onClick={() => setSelectedCategory("all")}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  selectedCategory === "all"
                    ? "bg-[#075e54] text-white shadow-xs"
                    : "bg-slate-50 hover:bg-emerald-50/60 hover:text-emerald-900 text-slate-600 border border-slate-200/70"
                }`}
              >
                All Contacts
              </button>

              {categories.map((cat) => {
                const isSelected = selectedCategory.toLowerCase() === cat.toLowerCase();
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      isSelected
                        ? "bg-[#075e54] text-white shadow-xs"
                        : "bg-slate-50 hover:bg-emerald-50/60 hover:text-emerald-900 text-slate-600 border border-slate-200/70"
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bulk Selection Banner in Green */}
          {selectedIds.size > 0 && (
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-[#075e54] border border-[#064e46] text-white text-xs animate-in fade-in duration-150 shadow-xs">
              <div className="flex items-center gap-2 font-medium px-1">
                <span className="flex h-1.5 w-1.5 rounded-full bg-emerald-300" />
                <span>
                  {selectedIds.size} contact{selectedIds.size === 1 ? "" : "s"} selected
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedIds(new Set())}
                  className="px-2.5 py-1 rounded-md text-xs font-medium text-emerald-100 hover:text-white hover:bg-[#064e46] transition-colors cursor-pointer"
                >
                  Deselect all
                </button>
                <button
                  type="button"
                  onClick={handleBulkDelete}
                  disabled={isPending}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-red-600 hover:bg-red-700 text-white text-xs font-medium transition-colors cursor-pointer disabled:opacity-50"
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
            <div className="inline-block animate-spin h-5 w-5 border-2 border-emerald-600 border-t-transparent rounded-full mb-2" />
            <p>Loading contacts...</p>
          </div>
        ) : contactsList.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-50/75 text-slate-500 font-semibold border-b border-slate-100 text-[11px] uppercase tracking-wider">
                <tr>
                  <th className="py-3 pl-4 pr-2 w-8">
                    <input
                      type="checkbox"
                      checked={isAllSelected}
                      onChange={handleToggleSelectAll}
                      className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 h-3.5 w-3.5 cursor-pointer"
                    />
                  </th>
                  <th
                    className="py-3 px-3 cursor-pointer select-none hover:text-emerald-900"
                    onClick={() => {
                      setSortField("name");
                      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
                    }}
                  >
                    <div className="flex items-center gap-1">
                      <span>Contact</span>
                      {sortField === "name" && (
                        <span className="text-emerald-700 font-bold">
                          {sortOrder === "asc" ? "↑" : "↓"}
                        </span>
                      )}
                    </div>
                  </th>
                  <th className="py-3 px-3">Category</th>
                  <th className="py-3 px-3">Company & Location</th>
                  <th
                    className="py-3 px-3 cursor-pointer select-none hover:text-emerald-900"
                    onClick={() => {
                      setSortField("createdAt");
                      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
                    }}
                  >
                    <div className="flex items-center gap-1">
                      <span>Date Added</span>
                      {sortField === "createdAt" && (
                        <span className="text-emerald-700 font-bold">
                          {sortOrder === "asc" ? "↑" : "↓"}
                        </span>
                      )}
                    </div>
                  </th>
                  <th className="py-3 pr-4 pl-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-normal text-slate-700">
                {contactsList.map((contact) => {
                  const isSelected = selectedIds.has(contact.id);
                  const isRowDeleting = deletingId === contact.id;

                  return (
                    <tr
                      key={contact.id}
                      onClick={() => setSelectedContactForDrawer(contact)}
                      className={`hover:bg-slate-50/80 transition-colors cursor-pointer ${
                        isSelected ? "bg-emerald-50/30" : ""
                      } ${isRowDeleting ? "opacity-40" : ""}`}
                    >
                      {/* Checkbox */}
                      <td
                        className="py-3 pl-4 pr-2"
                        onClick={(e) => handleToggleRow(contact.id, e)}
                      >
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => {}}
                          className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 h-3.5 w-3.5 cursor-pointer"
                        />
                      </td>

                      {/* Contact: Avatar + Name + Phone */}
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2.5">
                          <div className="h-7 w-7 rounded-lg bg-emerald-50 text-emerald-800 font-semibold flex items-center justify-center text-xs shrink-0 border border-emerald-200/80">
                            {getInitials(contact.name, contact.phoneNumber)}
                          </div>
                          <div>
                            <div className="font-semibold text-slate-900 text-xs">
                              {contact.name || "Unnamed Contact"}
                            </div>
                            <div className="font-mono text-[11px] text-slate-500 mt-0.5">
                              {contact.phoneNumber}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Category */}
                      <td className="py-3 px-3">
                        {contact.category ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200/70">
                            {contact.category}
                          </span>
                        ) : (
                          <span className="text-slate-300 text-xs">—</span>
                        )}
                      </td>

                      {/* Company & Location */}
                      <td className="py-3 px-3 text-slate-600">
                        {contact.company || contact.location ? (
                          <div>
                            <div className="font-medium text-slate-800 text-xs">
                              {contact.company || "—"}
                            </div>
                            {contact.location && (
                              <div className="text-[11px] text-slate-400">
                                {contact.location}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-300 text-xs">—</span>
                        )}
                      </td>

                      {/* Created Date */}
                      <td className="py-3 px-3 text-slate-500 text-[11px]">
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
                        className="py-3 pr-4 pl-3 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center justify-end gap-1">
                          {/* Live Chat Direct Link */}
                          <Link
                            href={`/live-chats?phone=${encodeURIComponent(
                              contact.phoneNumber
                            )}`}
                            title="Start WhatsApp Chat"
                            className="p-1.5 rounded-md text-emerald-700 hover:text-emerald-900 hover:bg-emerald-100/70 bg-emerald-50 transition-colors"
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
                            className="p-1 rounded-md text-slate-400 hover:text-emerald-800 hover:bg-emerald-50 transition-colors cursor-pointer"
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
                            className="p-1 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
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

            {/* Pagination Bar */}
            <div className="p-3.5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 bg-slate-50/50">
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
                  className="px-2.5 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors text-slate-700 text-xs font-medium cursor-pointer"
                >
                  Previous
                </button>

                <span className="px-2 py-1 text-slate-600 text-xs font-medium">
                  {pagination.page} / {pagination.totalPages || 1}
                </span>

                <button
                  type="button"
                  disabled={
                    pagination.page >= pagination.totalPages || isLoading
                  }
                  onClick={() => fetchContacts(pagination.page + 1)}
                  className="px-2.5 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors text-slate-700 text-xs font-medium cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* Empty State */
          <div className="p-10 text-center">
            <div className="h-10 w-10 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto mb-3 border border-emerald-200/70">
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
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                <path d="M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
            </div>
            <h3 className="text-sm font-semibold text-slate-900">
              {searchQuery || selectedCategory !== "all"
                ? "No matching contacts"
                : "No contacts yet"}
            </h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1">
              {searchQuery || selectedCategory !== "all"
                ? "No contacts match your current search or category filter criteria."
                : "Add individual customer numbers or import a CSV file to start building your audience."}
            </p>
            <div className="mt-4 flex items-center justify-center gap-2">
              {searchQuery || selectedCategory !== "all" ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setSelectedCategory("all");
                  }}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-emerald-50/50 hover:border-emerald-300 text-slate-700 text-xs font-medium transition-colors cursor-pointer"
                >
                  Clear Filters
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setIsImportModalOpen(true)}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-emerald-50/50 hover:border-emerald-300 text-slate-700 text-xs font-medium transition-colors shadow-2xs cursor-pointer"
                  >
                    Import CSV
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingContact(null);
                      setIsFormModalOpen(true);
                    }}
                    className="px-3.5 py-1.5 rounded-lg bg-[#075e54] hover:bg-[#064e46] text-white text-xs font-medium transition-colors shadow-xs cursor-pointer"
                  >
                    Add Contact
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

      {/* Delete Contact Confirmation Modal */}
      <DeleteContactModal
        isOpen={deleteModalState.isOpen}
        onClose={() => {
          if (!isDeleting) setDeleteModalState({ isOpen: false });
        }}
        onConfirm={handleConfirmDelete}
        contact={deleteModalState.contact}
        count={deleteModalState.isBulk ? selectedIds.size : 0}
        isDeleting={isDeleting}
      />
    </div>
  );
}
