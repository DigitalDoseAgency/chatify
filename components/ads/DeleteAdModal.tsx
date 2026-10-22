"use client";

import React, { useState } from "react";
import { Trash2, AlertCircle, RefreshCw, X } from "./icons";
import { type MetaAd } from "@/lib/db/schema/meta-ads";

interface DeleteAdModalProps {
  isOpen: boolean;
  onClose: () => void;
  ad: MetaAd | null;
  onDeleted: (deletedId: string, campaignId?: string) => void;
  isCampaignLevel?: boolean;
}

export function DeleteAdModal({
  isOpen,
  onClose,
  ad,
  onDeleted,
  isCampaignLevel = true,
}: DeleteAdModalProps) {
  const [deleteCampaign, setDeleteCampaign] = useState(isCampaignLevel);
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Sync deleteCampaign preference when modal opens
  React.useEffect(() => {
    if (isOpen) {
      setDeleteCampaign(isCampaignLevel);
      setErrorMessage(null);
    }
  }, [isOpen, isCampaignLevel]);

  if (!isOpen || !ad) return null;

  const handleDelete = async () => {
    setIsDeleting(true);
    setErrorMessage(null);

    try {
      const identifier = ad.id || ad.metaAdId || ad.metaCampaignId;
      const res = await fetch(
        `/api/whatsapp/ads/${encodeURIComponent(identifier)}?delete_campaign=${deleteCampaign}`,
        {
          method: "DELETE",
        }
      );

      const contentType = res.headers.get("content-type") || "";
      let data: any = null;
      if (contentType.includes("application/json")) {
        data = await res.json().catch(() => null);
      }

      if (!res.ok || !data?.success) {
        const errorMsg =
          data?.error ||
          (res.status === 401
            ? "Your session has expired. Please log in again."
            : res.status === 403
            ? "Forbidden. Business access required."
            : "Failed to delete ad from Meta Ads Manager.");
        throw new Error(errorMsg);
      }

      onDeleted(ad.id, ad.metaCampaignId);
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to delete ad.";
      setErrorMessage(msg);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200/90 space-y-5 animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0 border border-rose-100">
              <Trash2 className="w-5 h-5 text-rose-600" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-800">
                {deleteCampaign ? "Delete Campaign" : "Delete Ad"}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Permanently delete from Meta Ads Manager & Portal
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting}
            className="text-slate-400 hover:text-slate-600 p-1.5 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Error Alert */}
        {errorMessage && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span className="leading-relaxed">{errorMessage}</span>
          </div>
        )}

        {/* Warning info */}
        <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200/80 text-amber-900 text-xs space-y-1">
          <p className="font-semibold text-amber-950 flex items-center gap-1.5">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            Irreversible Action
          </p>
          <p className="text-amber-800 text-[11px] leading-relaxed">
            Deleting this {deleteCampaign ? "campaign" : "ad"} will immediately halt its delivery and stop further billing. Historical insights will also be purged.
          </p>
        </div>

        {/* Ad summary card */}
        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2">
          <div className="flex items-center gap-3">
            {ad.mediaUrl ? (
              <img
                src={ad.mediaUrl}
                alt=""
                className="w-12 h-12 rounded-lg object-cover border border-slate-200 shrink-0"
              />
            ) : (
              <div className="w-12 h-12 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold text-xs shrink-0 border border-emerald-100">
                WA
              </div>
            )}
            <div className="min-w-0 flex-1">
              <span className="font-bold text-xs text-slate-800 block truncate">
                {ad.name}
              </span>
              <span className="text-[11px] text-slate-500 block truncate">
                {ad.headline || "WhatsApp Click-to-Chat"}
              </span>
              <span className="text-[10px] text-slate-400 font-mono block">
                ID: {ad.metaAdId}
              </span>
            </div>
          </div>
        </div>

        {/* Scope selector */}
        {ad.metaCampaignId && (
          <div className="space-y-2 pt-1">
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
              Deletion Scope
            </label>
            <div className="space-y-1.5">
              <label className="flex items-start gap-2.5 p-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 cursor-pointer transition-colors text-xs">
                <input
                  type="radio"
                  name="deletionScope"
                  checked={deleteCampaign}
                  onChange={() => setDeleteCampaign(true)}
                  className="mt-0.5 text-rose-600 focus:ring-rose-500"
                />
                <div>
                  <span className="font-bold text-slate-800 block">
                    Entire Campaign (Recommended)
                  </span>
                  <span className="text-[11px] text-slate-500 block">
                    Deletes campaign, ad set, and all associated ads on Meta.
                  </span>
                </div>
              </label>

              <label className="flex items-start gap-2.5 p-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 cursor-pointer transition-colors text-xs">
                <input
                  type="radio"
                  name="deletionScope"
                  checked={!deleteCampaign}
                  onChange={() => setDeleteCampaign(false)}
                  className="mt-0.5 text-rose-600 focus:ring-rose-500"
                />
                <div>
                  <span className="font-bold text-slate-800 block">
                    This Ad Unit Only
                  </span>
                  <span className="text-[11px] text-slate-500 block">
                    Deletes only this specific ad unit, leaving the campaign container intact.
                  </span>
                </div>
              </label>
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting}
            className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold cursor-pointer transition-all disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleDelete}
            disabled={isDeleting}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shadow-md shadow-rose-600/20 cursor-pointer transition-all disabled:opacity-50"
          >
            {isDeleting ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Deleting on Meta...</span>
              </>
            ) : (
              <>
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Permanently</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
