"use client";

import React, { useState } from "react";
import { type MetaCatalog } from "@/lib/meta/catalog";

interface ManageCatalogsModalProps {
  isOpen: boolean;
  onClose: () => void;
  catalogs: MetaCatalog[];
  activeCatalogId: string | null;
  onCatalogCreated: (newCatalog: { id: string; name: string }) => void;
  onCatalogRenamed: (catalogId: string, newName: string) => void;
  onCatalogDeleted: (catalogId: string) => void;
}

export function ManageCatalogsModal({
  isOpen,
  onClose,
  catalogs,
  activeCatalogId,
  onCatalogCreated,
  onCatalogRenamed,
  onCatalogDeleted,
}: ManageCatalogsModalProps) {
  const [newCatalogName, setNewCatalogName] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const [editingCatalogId, setEditingCatalogId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [isRenaming, setIsRenaming] = useState(false);

  const [deletingCatalogId, setDeletingCatalogId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  if (!isOpen) return null;

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!newCatalogName.trim()) return;

    setIsCreating(true);
    setCreateError(null);

    try {
      const res = await fetch("/api/catalogs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newCatalogName.trim() }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to create catalog");
      }

      onCatalogCreated({ id: data.id, name: data.name });
      setNewCatalogName("");
    } catch (err: any) {
      setCreateError(err.message || "Failed to create catalog");
    } finally {
      setIsCreating(false);
    }
  }

  async function handleRename(catalogId: string) {
    if (!editingName.trim()) return;
    setIsRenaming(true);
    try {
      const res = await fetch(`/api/catalogs/${catalogId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: editingName.trim() }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to rename catalog");
      }

      onCatalogRenamed(catalogId, editingName.trim());
      setEditingCatalogId(null);
      setEditingName("");
    } catch (err: any) {
      alert(err.message || "Failed to rename catalog");
    } finally {
      setIsRenaming(false);
    }
  }

  async function handleDelete(catalogId: string) {
    if (catalogId === activeCatalogId) {
      alert("Cannot delete the active storefront catalog. Please switch to another catalog first.");
      return;
    }

    if (!confirm("Are you sure you want to permanently delete this catalog and all associated products?")) {
      return;
    }

    setIsDeleting(true);
    setDeletingCatalogId(catalogId);
    try {
      const res = await fetch(`/api/catalogs/${catalogId}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to delete catalog");
      }

      onCatalogDeleted(catalogId);
    } catch (err: any) {
      alert(err.message || "Failed to delete catalog");
    } finally {
      setIsDeleting(false);
      setDeletingCatalogId(null);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-emerald-950/40 backdrop-blur-xs">
      <div className="w-full max-w-xl rounded-xl bg-white shadow-xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-white">
          <div>
            <h2 className="text-base font-bold text-slate-800">
              Manage WhatsApp Catalogs
            </h2>
            <p className="text-xs text-slate-500">
              Create, rename, or remove product catalogs under your WhatsApp Business Account.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto">
          {/* Create Catalog Form */}
          <form onSubmit={handleCreate} className="p-4 rounded-lg border border-slate-200 bg-slate-50/70 space-y-3">
            <h3 className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
              Create New Catalog
            </h3>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="e.g. Festive Collection 2026"
                value={newCatalogName}
                onChange={(e) => setNewCatalogName(e.target.value)}
                disabled={isCreating}
                className="flex-1 px-3.5 py-2 text-sm rounded-lg border border-slate-300 bg-white text-slate-800 placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-[#008069]/20 focus:border-[#008069] transition-all"
              />
              <button
                type="submit"
                disabled={isCreating || !newCatalogName.trim()}
                className="px-4 py-2 text-sm font-semibold rounded-lg bg-[#008069] text-white hover:bg-[#006e5a] disabled:opacity-50 disabled:cursor-not-allowed shadow-2xs transition-colors shrink-0 cursor-pointer"
              >
                {isCreating ? "Creating..." : "Create"}
              </button>
            </div>
            {createError && (
              <p className="text-xs text-rose-600">{createError}</p>
            )}
          </form>

          {/* Existing Catalogs List */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Accessible Catalogs ({catalogs.length})
            </h3>
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden bg-white">
              {catalogs.length === 0 ? (
                <div className="p-6 text-center text-sm text-slate-500">
                  No catalogs found under your WhatsApp Business Account. Create one above to get started.
                </div>
              ) : (
                catalogs.map((catalog) => {
                  const isActive = catalog.id === activeCatalogId;
                  const isEditing = editingCatalogId === catalog.id;
                  const isDel = deletingCatalogId === catalog.id;

                  return (
                    <div
                      key={catalog.id}
                      className="p-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                    >
                      <div className="flex-1 min-w-0">
                        {isEditing ? (
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={editingName}
                              onChange={(e) => setEditingName(e.target.value)}
                              className="px-2.5 py-1 text-xs rounded-md border border-slate-300 bg-white text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-[#008069]/20 focus:border-[#008069]"
                              autoFocus
                            />
                            <button
                              onClick={() => handleRename(catalog.id)}
                              disabled={isRenaming}
                              className="px-2 py-1 text-xs font-semibold text-white bg-[#008069] rounded-md hover:bg-[#006e5a] transition-colors cursor-pointer"
                            >
                              Save
                            </button>
                            <button
                              onClick={() => {
                                setEditingCatalogId(null);
                                setEditingName("");
                              }}
                              className="px-2 py-1 text-xs text-slate-500 hover:text-slate-700 cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium text-slate-800 truncate">
                              {catalog.name}
                            </span>
                            {isActive && (
                              <span className="px-2 py-0.5 text-[10px] font-semibold tracking-wide rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                                ACTIVE STOREFRONT
                              </span>
                            )}
                          </div>
                        )}
                        <div className="flex items-center gap-3 mt-1 text-xs text-slate-400 font-mono">
                          <span>ID: {catalog.id}</span>
                          {typeof catalog.product_count === "number" && (
                            <span>• {catalog.product_count} products</span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {!isEditing && (
                          <button
                            onClick={() => {
                              setEditingCatalogId(catalog.id);
                              setEditingName(catalog.name);
                            }}
                            className="p-1.5 text-xs text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                            title="Rename catalog"
                          >
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                            </svg>
                          </button>
                        )}
                        <button
                          onClick={() => handleDelete(catalog.id)}
                          disabled={isActive || isDel || isDeleting}
                          title={isActive ? "Cannot delete active storefront catalog" : "Delete catalog"}
                          className="p-1.5 text-xs text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                        >
                          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end px-6 py-3.5 bg-slate-50/80 border-t border-slate-100">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-200/60 rounded-lg transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
