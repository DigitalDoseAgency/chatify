"use client";

import React, { useState, useMemo, useEffect, useRef, useTransition, useCallback } from "react";
import Link from "next/link";
import { type Contact } from "@/lib/db/schema";
import {
  deleteContactAction,
  bulkDeleteContactsAction,
} from "@/app/(dashboard)/contacts/actions";
import { useSocket } from "@/hooks/useSocket";
import ContactFormModal from "@/components/contacts/ContactFormModal";
import CsvImportModal from "@/components/contacts/CsvImportModal";
import ContactDetailsDrawer from "@/components/contacts/ContactDetailsDrawer";

export interface AgentContactsClientProps {
  initialContacts: Contact[];
  initialPagination?: {
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
  };
  initialCategories?: string[];
  userId: string;
}

export default function AgentContactsClient({
  initialContacts,
  initialPagination = { total: initialContacts.length, page: 1, pageSize: 20, totalPages: 1 },
  initialCategories = [],
  userId,
}: AgentContactsClientProps) {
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

  // Categories list
  const categories = useMemo(() => {
    const cats = new Set<string>(initialCategories);
    contactsList.forEach((c) => {
      if (c.category && c.category.trim()) {
        cats.add(c.category.trim());
      }
    });
    return Array.from(cats).sort();
  }, [contactsList, initialCategories]);

  // Debounce search query
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const showToast = (text: string, type: "success" | "error" = "success") => {
    setToastMessage({ type, text });
    setTimeout(() => setToastMessage(null), 3000);
  };

  // Fetch paginated data from API
  const fetchContacts = useCallback(
    async (page: number, search: string, category: string) => {
      setIsLoading(true);
      try {
        const params = new URLSearchParams();
        params.set("page", String(page));
        params.set("pageSize", String(pagination.pageSize));
        if (search) params.set("search", search);
        if (category && category !== "all") params.set("category", category);
        if (sortField) params.set("sortField", sortField);
        if (sortOrder) params.set("sortOrder", sortOrder);

        const res = await fetch(`/api/contacts?${params.toString()}`);
        if (!res.ok) {
          const errData = await res.json().catch(() => null);
          const errorMsg = errData?.error?.message || "Failed to fetch contacts.";
          console.error("[AgentContactsClient] API error:", res.status, errData);
          showToast(errorMsg, "error");
          return;
        }

        const json = await res.json();
        if (json.success) {
          setContactsList(json.data);
          if (json.pagination) {
            setPagination(json.pagination);
          }
        }
      } catch (err) {
        console.error("[AgentContactsClient] Error fetching contacts:", err);
        showToast("Failed to load contacts.", "error");
      } finally {
        setIsLoading(false);
      }
    },
    [pagination.pageSize, sortField, sortOrder]
  );

  const isFirstRender = useRef(true);
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    fetchContacts(1, debouncedSearch, selectedCategory);
  }, [debouncedSearch, selectedCategory, fetchContacts]);

  // Real-time socket updates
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

  const handleToggleSelectAll = () => {
    if (selectedIds.size === contactsList.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(contactsList.map((c) => c.id)));
    }
  };

  const handleToggleRow = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleDeleteContact = (contact: Contact) => {
    if (!window.confirm(`Are you sure you want to delete "${contact.name || contact.phoneNumber}"?`)) {
      return;
    }

    setDeletingId(contact.id);
    startTransition(async () => {
      const res = await deleteContactAction(contact.id);
      setDeletingId(null);
      if (res.success) {
        setContactsList((prev) => prev.filter((c) => c.id !== contact.id));
        showToast("Contact deleted successfully.");
      } else {
        showToast(res.error || "Failed to delete contact.", "error");
      }
    });
  };

  const handleBulkDelete = () => {
    const count = selectedIds.size;
    if (!count) return;
    if (!window.confirm(`Are you sure you want to delete ${count} selected contact${count > 1 ? "s" : ""}?`)) {
      return;
    }

    const ids = Array.from(selectedIds);
    startTransition(async () => {
      const res = await bulkDeleteContactsAction(ids);
      if (res.success) {
        setContactsList((prev) => prev.filter((c) => !selectedIds.has(c.id)));
        setSelectedIds(new Set());
        showToast(`Deleted ${res.data?.count || count} contacts.`);
      } else {
        showToast(res.error || "Failed to delete contacts.", "error");
      }
    });
  };

  const handleFormSuccess = (saved: Contact) => {
    if (editingContact) {
      setContactsList((prev) => prev.map((c) => (c.id === saved.id ? saved : c)));
      showToast("Contact updated successfully.");
    } else {
      setContactsList((prev) => [saved, ...prev]);
      showToast("Contact created successfully.");
    }
    setIsFormModalOpen(false);
    setEditingContact(null);
  };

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

  const isAllSelected = contactsList.length > 0 && selectedIds.size === contactsList.length;

  return (
    <div className="space-y-6">
      {/* Toast */}
      {toastMessage && (
        <div
          className={`fixed bottom-6 right-6 z-50 flex items-center gap-2 px-4 py-3 rounded-2xl shadow-xl text-xs font-semibold text-white animate-in slide-in-from-bottom-2 ${
            toastMessage.type === "success" ? "bg-slate-900 border border-slate-800" : "bg-red-600"
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              toastMessage.type === "success" ? "bg-emerald-400" : "bg-white"
            }`}
          />
          <span>{toastMessage.text}</span>
        </div>
      )}

      {/* Top Header & Actions Row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            Contacts & Audience
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Browse and manage customer phonebooks belonging to your assigned business tenant
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setIsImportModalOpen(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors shadow-2xs cursor-pointer"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 20 20"
              fill="currentColor"
              className="w-4 h-4 text-slate-500"
            >
              <path
                fillRule="evenodd"
                d="M4.5 2A1.5 1.5 0 003 3.5v13A1.5 1.5 0 004.5 18h11a1.5 1.5 0 001.5-1.5V7.621a1.5 1.5 0 00-.44-1.06l-4.12-4.122A1.5 1.5 0 0011.378 2H4.5zm4.75 6.75a.75.75 0 011.5 0v3.25h1.25a.75.75 0 010 1.5h-4a.75.75 0 010-1.5h1.25V8.75z"
                clipRule="evenodd"
              />
            </svg>
            <span>Import CSV</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setEditingContact(null);
              setIsFormModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-md shadow-emerald-600/20 transition-all cursor-pointer"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 20 20"
              fill="currentColor"
              className="w-4 h-4"
            >
              <path d="M10.75 4.75a.75.75 0 00-1.5 0v4.5h-4.5a.75.75 0 000 1.5h4.5v4.5a.75.75 0 001.5 0v-4.5h4.5a.75.75 0 000-1.5h-4.5v-4.5z" />
            </svg>
            <span>New Contact</span>
          </button>
        </div>
      </div>

      {/* Filter and Search Card */}
      <div className="rounded-2xl bg-white border border-slate-200/90 shadow-2xs p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
        {/* Search */}
        <div className="relative w-full sm:w-80">
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 20 20"
              fill="currentColor"
              className="w-4 h-4"
            >
              <path
                fillRule="evenodd"
                d="M9 3.5a5.5 5.5 0 100 11 5.5 5.5 0 000-11zM2 9a7 7 0 1112.452 4.391l3.328 3.329a.75.75 0 11-1.06 1.06l-3.329-3.328A7 7 0 012 9z"
                clipRule="evenodd"
              />
            </svg>
          </div>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search contacts by name or phone..."
            className="w-full rounded-xl bg-slate-50 border border-slate-200 pl-9 pr-3.5 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:bg-white focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
          />
        </div>

        {/* Category Filter */}
        <div className="flex items-center gap-2 self-end sm:self-center">
          <label htmlFor="agentContactCategory" className="text-xs text-slate-500 font-medium">
            Category:
          </label>
          <select
            id="agentContactCategory"
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-700 focus:bg-white focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
          >
            <option value="all">All Categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Bulk Action Banner */}
      {selectedIds.size > 0 && (
        <div className="flex items-center justify-between px-4 py-2.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 font-semibold">
          <span>{selectedIds.size} contact{selectedIds.size > 1 ? "s" : ""} selected</span>
          <button
            type="button"
            onClick={handleBulkDelete}
            disabled={isPending}
            className="px-3 py-1 rounded-xl bg-red-600 text-white font-semibold hover:bg-red-500 transition-colors cursor-pointer disabled:opacity-50"
          >
            Delete Selected
          </button>
        </div>
      )}

      {/* Contacts Table */}
      <div className="rounded-2xl bg-white border border-slate-200/90 shadow-2xs overflow-hidden">
        {isLoading ? (
          <div className="p-12 text-center text-xs text-slate-400">
            <div className="inline-block animate-spin h-6 w-6 border-2 border-emerald-600 border-t-transparent rounded-full mb-3" />
            <p>Loading contacts...</p>
          </div>
        ) : contactsList.length === 0 ? (
          <div className="p-12 text-center text-slate-500">
            <p className="text-sm font-semibold">No contacts found</p>
            <p className="text-xs text-slate-400 mt-1">
              Try adjusting your search criteria or add a new contact above.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-50/80 text-slate-400 font-semibold border-b border-slate-100 uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="py-3 pl-4 pr-2 w-10">
                    <input
                      type="checkbox"
                      checked={isAllSelected}
                      onChange={handleToggleSelectAll}
                      className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 h-4 w-4 cursor-pointer"
                    />
                  </th>
                  <th className="py-3 px-3">Contact</th>
                  <th className="py-3 px-3">Category</th>
                  <th className="py-3 px-3">Company & Location</th>
                  <th className="py-3 px-3">Created</th>
                  <th className="py-3 pr-4 pl-3 text-right">Actions</th>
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
                        className="py-3 pl-4 pr-2"
                        onClick={(e) => handleToggleRow(contact.id, e)}
                      >
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => {}}
                          className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 h-4 w-4 cursor-pointer"
                        />
                      </td>

                      {/* Name & Phone */}
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2.5">
                          <div className="h-8 w-8 rounded-xl bg-gradient-to-br from-emerald-500/15 to-teal-600/15 text-emerald-700 font-bold flex items-center justify-center text-xs shrink-0">
                            {getInitials(contact.name, contact.phoneNumber)}
                          </div>
                          <div>
                            <div className="font-semibold text-slate-900 text-xs">
                              {contact.name || "Unnamed Contact"}
                            </div>
                            <div className="font-mono text-[11px] text-slate-500">
                              {contact.phoneNumber}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Category */}
                      <td className="py-3 px-3">
                        {contact.category ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 text-slate-700">
                            {contact.category}
                          </span>
                        ) : (
                          <span className="text-slate-400 text-[11px]">—</span>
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
                          <span className="text-slate-400 text-xs">—</span>
                        )}
                      </td>

                      {/* Created */}
                      <td className="py-3 px-3 text-slate-400 text-[11px]">
                        {contact.createdAt
                          ? new Date(contact.createdAt).toLocaleDateString(undefined, {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            })
                          : "—"}
                      </td>

                      {/* Actions: Direct to /agent/chats! */}
                      <td
                        className="py-3 pr-4 pl-3 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center justify-end gap-1">
                          {/* Direct Chat Link pointing to /agent/chats */}
                          <Link
                            href={`/agent/chats?phone=${encodeURIComponent(contact.phoneNumber)}`}
                            title="Chat with Contact"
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

                          {/* Edit */}
                          <button
                            type="button"
                            onClick={() => {
                              setEditingContact(contact);
                              setIsFormModalOpen(true);
                            }}
                            title="Edit Contact"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-700 hover:bg-emerald-50 transition-colors cursor-pointer"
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

                          {/* Delete */}
                          <button
                            type="button"
                            onClick={() => handleDeleteContact(contact)}
                            title="Delete Contact"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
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
          </div>
        )}

        {/* Pagination */}
        {pagination.totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100 bg-slate-50/50 text-xs">
            <span className="text-slate-500">
              Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={pagination.page <= 1 || isLoading}
                onClick={() => fetchContacts(pagination.page - 1, debouncedSearch, selectedCategory)}
                className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={pagination.page >= pagination.totalPages || isLoading}
                onClick={() => fetchContacts(pagination.page + 1, debouncedSearch, selectedCategory)}
                className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                Next
              </button>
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
        onSuccess={handleFormSuccess}
      />

      {/* CSV Import Modal */}
      <CsvImportModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        onSuccess={() => fetchContacts(1, debouncedSearch, selectedCategory)}
      />

      {/* Contact Details Drawer */}
      <ContactDetailsDrawer
        contact={selectedContactForDrawer}
        isOpen={Boolean(selectedContactForDrawer)}
        onClose={() => setSelectedContactForDrawer(null)}
        onEdit={(contact) => {
          setSelectedContactForDrawer(null);
          setEditingContact(contact);
          setIsFormModalOpen(true);
        }}
        onDelete={(contact) => {
          setSelectedContactForDrawer(null);
          handleDeleteContact(contact);
        }}
      />
    </div>
  );
}
