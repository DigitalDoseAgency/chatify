"use client";

import React, { useState } from "react";
import Image from "next/image";
import {
  type FlowCanvasNode,
  type StartNodeData,
  type TextMessageNodeData,
  type ImageNodeData,
  type VideoNodeData,
  type DocumentNodeData,
  type CarouselNodeData,
  type CarouselCard,
  type ButtonsNodeData,
  type ButtonHeaderType,
  type ButtonItem,
  type SelectionListNodeData,
  type SelectionListSection,
  type SelectionListItem,
  type AdReferralTriggerNodeData,
} from "@/lib/types/flows";
import MediaPickerModal, { type UploadedMedia } from "../MediaPickerModal";
import {
  ZapIcon,
  MessageSquareIcon,
  MousePointerClickIcon,
  ListOrderedIcon,
  ImageIcon,
  VideoIcon,
  FileTextIcon,
  LayersIcon,
  TrashIcon,
  PlusIcon,
  CheckCircleIcon,
  MegaphoneIcon as Megaphone,
} from "../icons";

interface NodeEditorSidebarProps {
  node: FlowCanvasNode | null;
  onUpdateNodeData: (nodeId: string, data: any) => void;
  onDeleteNode: (nodeId: string) => void;
  onClose: () => void;
}

export default function NodeEditorSidebar({
  node,
  onUpdateNodeData,
  onDeleteNode,
  onClose,
}: NodeEditorSidebarProps) {
  // State for Media Picker Modal
  const [mediaPickerConfig, setMediaPickerConfig] = useState<{
    isOpen: boolean;
    allowedType: "image" | "video" | "document" | "all";
    title: string;
    onSelect: (media: UploadedMedia) => void;
  }>({
    isOpen: false,
    allowedType: "all",
    title: "Upload Media",
    onSelect: () => {},
  });

  if (!node) return null;

  const handleDataChange = (partial: Record<string, any>) => {
    onUpdateNodeData(node.id, {
      ...(node.data || {}),
      ...partial,
    });
  };

  const isStartNode = node.type === "start";

  const renderNodeIcon = () => {
    switch (node.type) {
      case "start":
        return <ZapIcon className="w-4 h-4 text-emerald-600" />;
      case "ad_referral":
        return <Megaphone className="w-4 h-4 text-indigo-600" />;
      case "text_message":
        return <MessageSquareIcon className="w-4 h-4 text-sky-600" />;
      case "buttons":
        return <MousePointerClickIcon className="w-4 h-4 text-teal-600" />;
      case "selection_list":
        return <ListOrderedIcon className="w-4 h-4 text-violet-600" />;
      case "image":
        return <ImageIcon className="w-4 h-4 text-amber-600" />;
      case "video":
        return <VideoIcon className="w-4 h-4 text-purple-600" />;
      case "document":
        return <FileTextIcon className="w-4 h-4 text-rose-600" />;
      case "carousel":
        return <LayersIcon className="w-4 h-4 text-indigo-600" />;
      default:
        return null;
    }
  };

  return (
    <aside className="w-80 sm:w-96 border-l border-slate-200/90 bg-white h-full flex flex-col shadow-xl z-20 transition-all">
      {/* Sidebar Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-slate-50/80">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-slate-100 border border-slate-200/80 flex items-center justify-center shadow-2xs">
            {renderNodeIcon()}
          </div>
          <div>
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wide">
              {node.type.replace("_", " ")} Node
            </h3>
            <p className="text-[10px] text-slate-400 font-mono">ID: {node.id}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-7 h-7 rounded-lg hover:bg-slate-200/60 text-slate-400 hover:text-slate-700 flex items-center justify-center transition-colors"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="w-4 h-4"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      {/* Editor Content Area */}
      <div className="flex-1 overflow-y-auto p-5 space-y-6">
        {/* START NODE EDITOR */}
        {node.type === "start" && (
          <StartEditor
            data={(node.data || {}) as StartNodeData}
            onChange={handleDataChange}
          />
        )}

        {/* ON AD REFERRAL TRIGGER NODE EDITOR */}
        {node.type === "ad_referral" && (
          <AdReferralEditor
            data={(node.data || {}) as AdReferralTriggerNodeData}
            onChange={handleDataChange}
          />
        )}

        {/* TEXT MESSAGE NODE EDITOR */}
        {node.type === "text_message" && (
          <TextMessageEditor
            data={(node.data || {}) as TextMessageNodeData}
            onChange={handleDataChange}
          />
        )}

        {/* IMAGE NODE EDITOR */}
        {node.type === "image" && (
          <ImageEditor
            data={(node.data || {}) as ImageNodeData}
            onChange={handleDataChange}
            openMediaPicker={(cb) =>
              setMediaPickerConfig({
                isOpen: true,
                allowedType: "image",
                title: "Select Image for Message",
                onSelect: cb,
              })
            }
          />
        )}

        {/* VIDEO NODE EDITOR */}
        {node.type === "video" && (
          <VideoEditor
            data={(node.data || {}) as VideoNodeData}
            onChange={handleDataChange}
            openMediaPicker={(cb) =>
              setMediaPickerConfig({
                isOpen: true,
                allowedType: "video",
                title: "Select Video for Message",
                onSelect: cb,
              })
            }
          />
        )}

        {/* DOCUMENT NODE EDITOR */}
        {node.type === "document" && (
          <DocumentEditor
            data={(node.data || {}) as DocumentNodeData}
            onChange={handleDataChange}
            openMediaPicker={(cb) =>
              setMediaPickerConfig({
                isOpen: true,
                allowedType: "document",
                title: "Select Document File",
                onSelect: cb,
              })
            }
          />
        )}

        {/* CAROUSEL NODE EDITOR */}
        {node.type === "carousel" && (
          <CarouselEditor
            data={(node.data || {}) as CarouselNodeData}
            onChange={handleDataChange}
            openMediaPicker={(cb) =>
              setMediaPickerConfig({
                isOpen: true,
                allowedType: "image",
                title: "Select Carousel Card Image",
                onSelect: cb,
              })
            }
          />
        )}

        {/* BUTTONS NODE EDITOR */}
        {node.type === "buttons" && (
          <ButtonsEditor
            data={(node.data || {}) as ButtonsNodeData}
            onChange={handleDataChange}
            openMediaPicker={(type, cb) =>
              setMediaPickerConfig({
                isOpen: true,
                allowedType: type,
                title: `Select Header ${type}`,
                onSelect: cb,
              })
            }
          />
        )}

        {/* SELECTION LIST NODE EDITOR */}
        {node.type === "selection_list" && (
          <SelectionListEditor
            data={(node.data || {}) as SelectionListNodeData}
            onChange={handleDataChange}
          />
        )}
      </div>

      {/* Sidebar Footer: Delete Node */}
      <div className="p-4 border-t border-slate-100 bg-slate-50/50">
        {!isStartNode ? (
          <button
            type="button"
            onClick={() => onDeleteNode(node.id)}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200/80 transition-colors"
          >
            <TrashIcon className="w-4 h-4" />
            <span>Delete This Node</span>
          </button>
        ) : (
          <div className="text-center text-[11px] text-slate-400 italic">
            The Start Node cannot be deleted.
          </div>
        )}
      </div>

      {/* Media Picker Dialog */}
      <MediaPickerModal
        isOpen={mediaPickerConfig.isOpen}
        allowedType={mediaPickerConfig.allowedType}
        title={mediaPickerConfig.title}
        onClose={() => setMediaPickerConfig((prev) => ({ ...prev, isOpen: false }))}
        onSelect={(media) => {
          mediaPickerConfig.onSelect(media);
          setMediaPickerConfig((prev) => ({ ...prev, isOpen: false }));
        }}
      />
    </aside>
  );
}

// ==========================================
// 1. START NODE EDITOR
// ==========================================
function StartEditor({
  data,
  onChange,
}: {
  data: StartNodeData;
  onChange: (d: Partial<StartNodeData>) => void;
}) {
  const triggers = Array.isArray(data?.triggers) ? data.triggers : [];
  const [newTrigger, setNewTrigger] = useState("");

  const handleAddTrigger = () => {
    const val = newTrigger.trim().toLowerCase();
    if (!val) return;
    if (triggers.length >= 4) return;
    if (triggers.includes(val)) return;

    onChange({ triggers: [...triggers, val] });
    setNewTrigger("");
  };

  const handleRemoveTrigger = (index: number) => {
    onChange({ triggers: triggers.filter((_, i) => i !== index) });
  };

  return (
    <div className="space-y-4">
      <div>
        <label className="block text-xs font-bold text-slate-800 mb-1">
          Trigger Keywords / Phrases (Up to 4)
        </label>
        <p className="text-xs text-slate-500 mb-3 leading-relaxed">
          When an incoming message matches one of these words or sentences, this flow will be
          automatically triggered.
        </p>

        <div className="flex gap-2 mb-3">
          <input
            type="text"
            value={newTrigger}
            disabled={triggers.length >= 4}
            onChange={(e) => setNewTrigger(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleAddTrigger();
              }
            }}
            placeholder={
              triggers.length >= 4
                ? "Max 4 triggers reached"
                : "Type keyword and press Enter (e.g. hi, support)"
            }
            className="flex-1 px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-slate-800 disabled:opacity-50"
          />
          <button
            type="button"
            disabled={triggers.length >= 4 || !newTrigger.trim()}
            onClick={handleAddTrigger}
            className="px-3.5 py-2 text-xs font-bold bg-emerald-600 text-white rounded-xl hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
          >
            Add
          </button>
        </div>

        {/* Chips list */}
        <div className="space-y-2">
          {triggers.map((trigger, idx) => (
            <div
              key={idx}
              className="flex items-center justify-between px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-800"
            >
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold flex items-center justify-center">
                  {idx + 1}
                </span>
                <span>{trigger}</span>
              </div>
              <button
                type="button"
                onClick={() => handleRemoveTrigger(idx)}
                className="text-slate-400 hover:text-rose-600 transition-colors p-1"
                title="Remove trigger"
              >
                <TrashIcon className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}

          {triggers.length === 0 && (
            <p className="text-xs text-amber-700 bg-amber-50 p-3 rounded-xl border border-amber-200/80">
              Please add at least 1 trigger word or phrase so users can start this flow.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

// ==========================================
// 1B. ON AD REFERRAL TRIGGER NODE EDITOR
// ==========================================
function AdReferralEditor({
  data,
  onChange,
}: {
  data: AdReferralTriggerNodeData;
  onChange: (d: Partial<AdReferralTriggerNodeData>) => void;
}) {
  const mode = data.triggerMode || "all";

  return (
    <div className="space-y-4">
      <div>
        <label className="block text-xs font-bold text-slate-800 mb-1">
          WhatsApp Ad Referral Trigger
        </label>
        <p className="text-xs text-slate-500 mb-3 leading-relaxed">
          Automatically fires this flow the moment a customer messages after tapping a Click to WhatsApp ad.
        </p>

        <div className="grid grid-cols-2 gap-2 mb-4">
          <button
            type="button"
            onClick={() => onChange({ triggerMode: "all" })}
            className={`py-2 px-3 rounded-xl border text-xs font-semibold cursor-pointer transition-all ${
              mode === "all"
                ? "bg-indigo-50 border-indigo-500 text-indigo-700 ring-2 ring-indigo-500/20 shadow-2xs"
                : "border-slate-200 text-slate-600 hover:border-slate-300"
            }`}
          >
            All Ad Leads
          </button>
          <button
            type="button"
            onClick={() => onChange({ triggerMode: "specific" })}
            className={`py-2 px-3 rounded-xl border text-xs font-semibold cursor-pointer transition-all ${
              mode === "specific"
                ? "bg-indigo-50 border-indigo-500 text-indigo-700 ring-2 ring-indigo-500/20 shadow-2xs"
                : "border-slate-200 text-slate-600 hover:border-slate-300"
            }`}
          >
            Specific Ad ID
          </button>
        </div>

        {mode === "specific" && (
          <div className="space-y-2 mb-4">
            <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
              Filter by WhatsApp Ad ID
            </label>
            <input
              type="text"
              value={data.adIdFilter || ""}
              onChange={(e) => onChange({ adIdFilter: e.target.value.trim() })}
              placeholder="e.g. 120209876543210004"
              className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 text-slate-800 font-mono"
            />
            <p className="text-[10px] text-slate-400">
              Only leads originating from this specific WhatsApp Ad ID will enter this flow.
            </p>
          </div>
        )}

        <div className="p-3 bg-indigo-50/60 border border-indigo-100 rounded-xl text-[11px] text-indigo-800 space-y-1 mt-3">
          <span className="font-bold block flex items-center gap-1.5 text-indigo-800">
            <Megaphone className="w-3.5 h-3.5" /> Referral Variables Available:
          </span>
          <p className="text-[11px] text-indigo-800/80 leading-relaxed">
            Use <code className="font-bold bg-white px-1 py-0.5 rounded border border-indigo-200 text-indigo-700">{"{{ad_headline}}"}</code>, <code className="font-bold bg-white px-1 py-0.5 rounded border border-indigo-200 text-indigo-700">{"{{ad_id}}"}</code>, and <code className="font-bold bg-white px-1 py-0.5 rounded border border-indigo-200 text-indigo-700">{"{{referral_body}}"}</code> in downstream message nodes to personalize responses.
          </p>
        </div>
      </div>
    </div>
  );
}

// ==========================================
// 2. TEXT MESSAGE NODE EDITOR
// ==========================================
function TextMessageEditor({
  data,
  onChange,
}: {
  data: TextMessageNodeData;
  onChange: (d: Partial<TextMessageNodeData>) => void;
}) {
  return (
    <div className="space-y-4">
      <div>
        <label className="block text-xs font-bold text-slate-800 mb-1">
          Message Body <span className="text-rose-500">*</span>
        </label>
        <p className="text-xs text-slate-500 mb-2 leading-relaxed">
          The text message delivered to the client. Supports formatting: *bold*, _italic_, ~strike~.
        </p>

        <textarea
          rows={6}
          value={data.bodyText || ""}
          onChange={(e) => onChange({ bodyText: e.target.value })}
          placeholder="Type your WhatsApp message text here..."
          className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 text-slate-800 leading-relaxed resize-y"
        />
        <div className="flex justify-between items-center text-[10px] text-slate-400 mt-1">
          <span>Required field</span>
          <span>{(data.bodyText || "").length} characters</span>
        </div>
      </div>
    </div>
  );
}

// ==========================================
// 3. IMAGE NODE EDITOR
// ==========================================
function ImageEditor({
  data,
  onChange,
  openMediaPicker,
}: {
  data: ImageNodeData;
  onChange: (d: Partial<ImageNodeData>) => void;
  openMediaPicker: (cb: (m: UploadedMedia) => void) => void;
}) {
  const mediaUrl = data.filename ? `/api/medias/${data.filename}` : data.mediaUrl;

  return (
    <div className="space-y-4">
      <div>
        <label className="block text-xs font-bold text-slate-800 mb-1">
          Image Media <span className="text-rose-500">*</span>
        </label>
        <p className="text-xs text-slate-500 mb-2.5">
          Upload an image to send to users.
        </p>

        {mediaUrl ? (
          <div className="space-y-2.5">
            <div className="relative aspect-video w-full rounded-lg overflow-hidden bg-slate-100 border border-slate-200">
              <Image
                src={mediaUrl}
                alt={data.filename || "Selected Image"}
                fill
                sizes="320px"
                className="object-cover"
              />
            </div>
            <div className="flex items-center justify-between bg-slate-50 border border-slate-200 p-2 rounded-lg">
              <span className="text-xs font-medium text-slate-700 truncate pr-2">
                {data.filename}
              </span>
              <button
                type="button"
                onClick={() =>
                  openMediaPicker((media) => {
                    onChange({
                      mediaId: media.id,
                      filename: media.filename,
                      mediaUrl: media.url || `/api/medias/${media.filename}`,
                    });
                  })
                }
                className="text-xs font-bold text-amber-600 hover:text-amber-700 shrink-0 cursor-pointer"
              >
                Change
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() =>
              openMediaPicker((media) => {
                onChange({
                  mediaId: media.id,
                  filename: media.filename,
                  mediaUrl: media.url || `/api/medias/${media.filename}`,
                });
              })
            }
            className="w-full py-8 border-2 border-dashed border-slate-300 bg-slate-50/50 hover:bg-slate-100/70 rounded-lg flex flex-col items-center justify-center gap-2 text-slate-600 transition-colors cursor-pointer"
          >
            <ImageIcon className="w-7 h-7 text-slate-400 stroke-[1.5]" />
            <span className="text-xs font-semibold">Upload Image</span>
          </button>
        )}
      </div>

      <div>
        <label className="block text-xs font-bold text-slate-800 mb-1">
          Caption <span className="text-slate-400 font-normal">(Optional)</span>
        </label>
        <textarea
          rows={3}
          value={data.caption || ""}
          onChange={(e) => onChange({ caption: e.target.value })}
          placeholder="Add an optional image caption..."
          className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 text-slate-800 resize-y"
        />
      </div>
    </div>
  );
}

// ==========================================
// 4. VIDEO NODE EDITOR
// ==========================================
function VideoEditor({
  data,
  onChange,
  openMediaPicker,
}: {
  data: VideoNodeData;
  onChange: (d: Partial<VideoNodeData>) => void;
  openMediaPicker: (cb: (m: UploadedMedia) => void) => void;
}) {
  return (
    <div className="space-y-4">
      <div>
        <label className="block text-xs font-bold text-slate-800 mb-1">
          Video Media <span className="text-rose-500">*</span>
        </label>
        <p className="text-xs text-slate-500 mb-2.5">
          Upload an MP4 or video file.
        </p>

        {data.filename ? (
          <div className="space-y-2">
            <div className="flex items-center justify-between p-3 bg-slate-50 border border-slate-200 rounded-lg">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-purple-100 text-purple-700 flex items-center justify-center shrink-0">
                  <VideoIcon className="w-5 h-5 stroke-[2]" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-800 truncate">{data.filename}</p>
                  <p className="text-[10px] text-slate-400">Video attached</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  openMediaPicker((media) => {
                    onChange({
                      mediaId: media.id,
                      filename: media.filename,
                      mediaUrl: media.url || `/api/medias/${media.filename}`,
                    });
                  })
                }
                className="text-xs font-bold text-purple-700 hover:text-purple-800 ml-2 cursor-pointer"
              >
                Change
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() =>
              openMediaPicker((media) => {
                onChange({
                  mediaId: media.id,
                  filename: media.filename,
                  mediaUrl: media.url || `/api/medias/${media.filename}`,
                });
              })
            }
            className="w-full py-8 border-2 border-dashed border-slate-300 bg-slate-50/50 hover:bg-slate-100/70 rounded-lg flex flex-col items-center justify-center gap-2 text-slate-600 transition-colors cursor-pointer"
          >
            <VideoIcon className="w-7 h-7 text-slate-400 stroke-[1.5]" />
            <span className="text-xs font-semibold">Upload Video</span>
          </button>
        )}
      </div>

      <div>
        <label className="block text-xs font-bold text-slate-800 mb-1">
          Caption <span className="text-slate-400 font-normal">(Optional)</span>
        </label>
        <textarea
          rows={3}
          value={data.caption || ""}
          onChange={(e) => onChange({ caption: e.target.value })}
          placeholder="Add an optional video caption..."
          className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 text-slate-800 resize-y"
        />
      </div>
    </div>
  );
}

// ==========================================
// 5. DOCUMENT NODE EDITOR
// ==========================================
function DocumentEditor({
  data,
  onChange,
  openMediaPicker,
}: {
  data: DocumentNodeData;
  onChange: (d: Partial<DocumentNodeData>) => void;
  openMediaPicker: (cb: (m: UploadedMedia) => void) => void;
}) {
  return (
    <div className="space-y-4">
      <div>
        <label className="block text-xs font-bold text-slate-800 mb-1">
          Document File <span className="text-rose-500">*</span>
        </label>
        <p className="text-xs text-slate-500 mb-2.5">
          Upload a PDF or document file.
        </p>

        {data.filename ? (
          <div className="flex items-center justify-between p-3 bg-slate-50 border border-slate-200 rounded-lg">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                <FileTextIcon className="w-5 h-5 stroke-[2]" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-800 truncate">{data.filename}</p>
                <p className="text-[10px] text-slate-400">Document attached</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                openMediaPicker((media) => {
                  onChange({
                    mediaId: media.id,
                    filename: media.filename,
                    documentName: data.documentName || media.filename,
                    mediaUrl: media.url || `/api/medias/${media.filename}`,
                  });
                })
              }
              className="text-xs font-bold text-rose-700 hover:text-rose-800 ml-2 cursor-pointer"
            >
              Change
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() =>
              openMediaPicker((media) => {
                onChange({
                  mediaId: media.id,
                  filename: media.filename,
                  documentName: media.filename,
                  mediaUrl: media.url || `/api/medias/${media.filename}`,
                });
              })
            }
            className="w-full py-8 border-2 border-dashed border-slate-300 bg-slate-50/50 hover:bg-slate-100/70 rounded-lg flex flex-col items-center justify-center gap-2 text-slate-600 transition-colors cursor-pointer"
          >
            <FileTextIcon className="w-7 h-7 text-slate-400 stroke-[1.5]" />
            <span className="text-xs font-semibold">Upload Document</span>
          </button>
        )}
      </div>

      {/* Required Document Name with Extension */}
      <div>
        <label className="block text-xs font-bold text-slate-800 mb-1">
          Document Display Name (with extension) <span className="text-rose-500">*</span>
        </label>
        <p className="text-xs text-slate-500 mb-2">
          The file name shown in WhatsApp (e.g. <span className="font-mono">Product_Catalog.pdf</span>)
        </p>
        <input
          type="text"
          value={data.documentName || ""}
          onChange={(e) => onChange({ documentName: e.target.value })}
          placeholder="e.g. Brochure.pdf"
          className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 text-slate-800 font-mono"
        />
      </div>

      <div>
        <label className="block text-xs font-bold text-slate-800 mb-1">
          Caption <span className="text-slate-400 font-normal">(Optional)</span>
        </label>
        <textarea
          rows={3}
          value={data.caption || ""}
          onChange={(e) => onChange({ caption: e.target.value })}
          placeholder="Add an optional document caption..."
          className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 text-slate-800 resize-y"
        />
      </div>
    </div>
  );
}

// ==========================================
// 6. CAROUSEL NODE EDITOR
// ==========================================
function CarouselEditor({
  data,
  onChange,
  openMediaPicker,
}: {
  data: CarouselNodeData;
  onChange: (d: Partial<CarouselNodeData>) => void;
  openMediaPicker: (cb: (m: UploadedMedia) => void) => void;
}) {
  const cards = Array.isArray(data?.cards) ? data.cards : [];

  const handleAddCard = () => {
    const newCard: CarouselCard = {
      id: `card_${Date.now()}`,
      description: "",
      buttonText: "View Details",
      url: "",
    };
    onChange({ cards: [...cards, newCard] });
  };

  const handleUpdateCard = (idx: number, partial: Partial<CarouselCard>) => {
    const updated = cards.map((c, i) => (i === idx ? { ...c, ...partial } : c));
    onChange({ cards: updated });
  };

  const handleRemoveCard = (idx: number) => {
    if (cards.length <= 2) {
      alert("A carousel node must have a minimum of 2 cards.");
      return;
    }
    onChange({ cards: cards.filter((_, i) => i !== idx) });
  };

  return (
    <div className="space-y-5">
      <div>
        <label className="block text-xs font-bold text-slate-800 mb-1">
          Carousel Body Text <span className="text-rose-500">*</span>
        </label>
        <textarea
          rows={3}
          value={data.bodyText || ""}
          onChange={(e) => onChange({ bodyText: e.target.value })}
          placeholder="Introductory body text for this carousel message..."
          className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 text-slate-800 resize-y"
        />
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-xs font-bold text-slate-800">
              Carousel Cards ({cards.length}) <span className="text-rose-500">*</span>
            </span>
            <p className="text-[11px] text-slate-400">Minimum 2 cards required</p>
          </div>
          <button
            type="button"
            onClick={handleAddCard}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 text-slate-700 border border-slate-200 rounded-xl text-xs font-semibold hover:bg-slate-200/80 transition-colors"
          >
            <PlusIcon className="w-3.5 h-3.5" />
            <span>Add Card</span>
          </button>
        </div>

        {cards.map((card, idx) => {
          const cardImgUrl = card.filename
            ? `/api/medias/${card.filename}`
            : card.mediaUrl;

          return (
            <div
              key={card.id || idx}
              className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-3 relative group"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800">
                  Card #{idx + 1}
                </span>
                <button
                  type="button"
                  onClick={() => handleRemoveCard(idx)}
                  className="text-xs text-rose-500 hover:text-rose-700 font-semibold"
                >
                  Remove
                </button>
              </div>

              {/* Image Picker */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Card Image <span className="text-rose-500">*</span>
                </label>
                {cardImgUrl ? (
                  <div className="flex items-center gap-2.5">
                    <div className="relative w-14 h-14 rounded-xl overflow-hidden bg-slate-200 shrink-0 border border-slate-300">
                      <Image
                        src={cardImgUrl}
                        alt="Card"
                        fill
                        sizes="56px"
                        className="object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-slate-700 truncate">
                        {card.filename}
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          openMediaPicker((media) => {
                            handleUpdateCard(idx, {
                              mediaId: media.id,
                              filename: media.filename,
                              mediaUrl: media.url || `/api/medias/${media.filename}`,
                            });
                          })
                        }
                        className="text-[11px] font-bold text-indigo-600 hover:text-indigo-700 cursor-pointer"
                      >
                        Change Image
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      openMediaPicker((media) => {
                        handleUpdateCard(idx, {
                          mediaId: media.id,
                          filename: media.filename,
                          mediaUrl: media.url || `/api/medias/${media.filename}`,
                        });
                      })
                    }
                    className="w-full py-3 border border-dashed border-slate-300 bg-white rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-50 flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <ImageIcon className="w-4 h-4 text-slate-400" />
                    <span>Upload Image</span>
                  </button>
                )}
              </div>

              {/* Description */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Description <span className="text-slate-400 font-normal">(Optional)</span>
                </label>
                <input
                  type="text"
                  value={card.description || ""}
                  onChange={(e) =>
                    handleUpdateCard(idx, { description: e.target.value })
                  }
                  placeholder="e.g. Summer Special Offer 20% off"
                  className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 text-slate-800"
                />
              </div>

              {/* Button Text */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Button Text
                  </label>
                  <input
                    type="text"
                    value={card.buttonText || ""}
                    onChange={(e) =>
                      handleUpdateCard(idx, { buttonText: e.target.value })
                    }
                    placeholder="e.g. View Deal"
                    className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 text-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Button URL
                  </label>
                  <input
                    type="url"
                    value={card.url || ""}
                    onChange={(e) =>
                      handleUpdateCard(idx, { url: e.target.value })
                    }
                    placeholder="https://..."
                    className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 text-slate-800"
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ==========================================
// 7. BUTTONS NODE EDITOR
// ==========================================
function ButtonsEditor({
  data,
  onChange,
  openMediaPicker,
}: {
  data: ButtonsNodeData;
  onChange: (d: Partial<ButtonsNodeData>) => void;
  openMediaPicker: (
    type: "image" | "video" | "document",
    cb: (m: UploadedMedia) => void
  ) => void;
}) {
  const headerType = data.headerType || "none";
  const rawButtons = Array.isArray(data.buttons) ? data.buttons : [];
  const buttons: ButtonItem[] = (
    rawButtons.length > 0
      ? rawButtons
      : [
          { id: "btn_1", label: "Button 1" },
          { id: "btn_2", label: "Button 2" },
          { id: "btn_3", label: "Button 3" },
        ]
  ).map((btn: any, idx: number) => ({
    id: btn?.id || `btn_${idx + 1}`,
    label: (btn?.label ?? btn?.title ?? `Button ${idx + 1}`).toString(),
  }));

  // Guarantee exactly 3 buttons
  const normalizedButtons = [...buttons];
  while (normalizedButtons.length < 3) {
    normalizedButtons.push({
      id: `btn_${Date.now()}_${normalizedButtons.length}`,
      label: `Button ${normalizedButtons.length + 1}`,
    });
  }
  const exact3Buttons = normalizedButtons.slice(0, 3);

  const handleButtonLabelChange = (idx: number, label: string) => {
    const updated = exact3Buttons.map((b, i) =>
      i === idx ? { ...b, label: (label || "").slice(0, 20) } : b
    );
    onChange({ buttons: updated });
  };

  return (
    <div className="space-y-5">
      {/* Header Selector */}
      <div>
        <label className="block text-xs font-bold text-slate-800 mb-1">
          Message Header Type
        </label>
        <p className="text-xs text-slate-500 mb-2">
          Select what type of header to display at top of this message.
        </p>

        <div className="grid grid-cols-3 gap-1.5 bg-slate-100 p-1 rounded-xl text-xs font-semibold text-slate-700 mb-3">
          {(["none", "text", "image", "video", "document"] as ButtonHeaderType[]).map(
            (type) => (
              <button
                key={type}
                type="button"
                onClick={() => {
                  onChange({ headerType: type });
                  if (type === "image" || type === "video" || type === "document") {
                    openMediaPicker(type, (media) => {
                      onChange({
                        headerType: type,
                        headerMediaId: media.id,
                        headerFilename: media.filename,
                        headerMediaUrl: media.url || `/api/medias/${media.filename}`,
                      });
                    });
                  }
                }}
                className={`py-1.5 px-2 rounded-lg capitalize transition-all text-center ${
                  headerType === type
                    ? "bg-white text-teal-700 shadow-xs font-bold"
                    : "hover:text-slate-800"
                }`}
              >
                {type}
              </button>
            )
          )}
        </div>

        {/* Text Header Input (Max 60 chars) */}
        {headerType === "text" && (
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
              Header Text (Max 60 chars)
            </label>
            <input
              type="text"
              maxLength={60}
              value={data.headerText || ""}
              onChange={(e) => onChange({ headerText: e.target.value })}
              placeholder="e.g. Special Announcement"
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500/20 text-slate-800"
            />
            <span className="text-[10px] text-slate-400 block text-right mt-0.5">
              {(data.headerText || "").length}/60
            </span>
          </div>
        )}

        {/* Media Header Preview */}
        {(headerType === "image" ||
          headerType === "video" ||
          headerType === "document") && (
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between">
            <span className="text-xs font-medium text-slate-700 truncate pr-2">
              {data.headerFilename || `No ${headerType} uploaded`}
            </span>
            <button
              type="button"
              onClick={() =>
                openMediaPicker(headerType, (media) => {
                  onChange({
                    headerMediaId: media.id,
                    headerFilename: media.filename,
                    headerMediaUrl: media.url || `/api/medias/${media.filename}`,
                  });
                })
              }
              className="text-xs font-bold text-teal-700 hover:text-teal-800 shrink-0 cursor-pointer"
            >
              Upload {headerType.charAt(0).toUpperCase() + headerType.slice(1)}
            </button>
          </div>
        )}
      </div>

      {/* Body Text */}
      <div>
        <label className="block text-xs font-bold text-slate-800 mb-1">
          Body Text <span className="text-rose-500">*</span>
        </label>
        <textarea
          rows={4}
          value={data.bodyText || ""}
          onChange={(e) => onChange({ bodyText: e.target.value })}
          placeholder="Main message content before the buttons..."
          className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 text-slate-800 resize-y"
        />
      </div>

      {/* Optional Footer Text */}
      <div>
        <label className="block text-xs font-bold text-slate-800 mb-1">
          Footer Text <span className="text-slate-400 font-normal">(Optional)</span>
        </label>
        <input
          type="text"
          value={data.footerText || ""}
          onChange={(e) => onChange({ footerText: e.target.value })}
          placeholder="e.g. Reply by tapping one button"
          className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500/20 text-slate-800"
        />
      </div>

      {/* 3 Buttons Editor */}
      <div className="space-y-2.5">
        <label className="block text-xs font-bold text-slate-800">
          3 Branching Buttons (Max 20 chars each) <span className="text-rose-500">*</span>
        </label>
        <p className="text-[11px] text-slate-500 leading-relaxed">
          Each button creates a separate branch handle on the canvas so you can connect it to a different next step.
        </p>

        {exact3Buttons.map((btn, idx) => {
          const btnLabel = (btn?.label ?? (btn as any)?.title ?? "").toString();
          return (
            <div key={btn.id || idx} className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-slate-200 text-slate-700 text-[10px] font-bold flex items-center justify-center shrink-0">
                  {idx + 1}
                </span>
                <input
                  type="text"
                  maxLength={20}
                  value={btnLabel}
                  onChange={(e) => handleButtonLabelChange(idx, e.target.value)}
                  placeholder={`Button ${idx + 1} Label`}
                  className="flex-1 px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500/20 text-slate-800"
                />
                <span className="text-[10px] text-slate-400 shrink-0">
                  {btnLabel.length}/20
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ==========================================
// 8. SELECTION LIST NODE EDITOR
// ==========================================
function SelectionListEditor({
  data,
  onChange,
}: {
  data: SelectionListNodeData;
  onChange: (d: Partial<SelectionListNodeData>) => void;
}) {
  const rawSections = Array.isArray(data.sections) ? data.sections : [];
  const sections: SelectionListSection[] = (
    rawSections.length > 0
      ? rawSections
      : [
          {
            id: "sec_1",
            title: "General Options",
            items: [
              { id: "item_1", title: "Option 1", description: "First choice" },
              { id: "item_2", title: "Option 2", description: "Second choice" },
            ],
          },
        ]
  ).map((s: any, sIdx: number) => ({
    id: s?.id || `sec_${sIdx + 1}`,
    title: (s?.title || `Section ${sIdx + 1}`).toString(),
    items: (Array.isArray(s?.items) ? s.items : []).map((it: any, itIdx: number) => ({
      id: it?.id || `item_${itIdx + 1}`,
      title: (it?.title || `Item ${itIdx + 1}`).toString(),
      description: (it?.description || "").toString(),
    })),
  }));

  const handleAddSection = () => {
    const newSection: SelectionListSection = {
      id: `sec_${Date.now()}`,
      title: `Section ${sections.length + 1}`,
      items: [{ id: `item_${Date.now()}`, title: "New Item", description: "" }],
    };
    onChange({ sections: [...sections, newSection] });
  };

  const handleUpdateSectionTitle = (secIdx: number, title: string) => {
    const updated = sections.map((s, i) => (i === secIdx ? { ...s, title } : s));
    onChange({ sections: updated });
  };

  const handleRemoveSection = (secIdx: number) => {
    if (sections.length <= 1) {
      alert("A selection list must have at least 1 section.");
      return;
    }
    onChange({ sections: sections.filter((_, i) => i !== secIdx) });
  };

  const handleAddItem = (secIdx: number) => {
    const updated = sections.map((s, i) => {
      if (i === secIdx) {
        const currentItems = Array.isArray(s.items) ? s.items : [];
        return {
          ...s,
          items: [
            ...currentItems,
            { id: `item_${Date.now()}`, title: `Item ${currentItems.length + 1}`, description: "" },
          ],
        };
      }
      return s;
    });
    onChange({ sections: updated });
  };

  const handleUpdateItem = (
    secIdx: number,
    itemIdx: number,
    partial: Partial<SelectionListItem>
  ) => {
    const updated = sections.map((s, i) => {
      if (i === secIdx) {
        const currentItems = Array.isArray(s.items) ? s.items : [];
        const items = currentItems.map((item, j) =>
          j === itemIdx ? { ...item, ...partial } : item
        );
        return { ...s, items };
      }
      return s;
    });
    onChange({ sections: updated });
  };

  const handleRemoveItem = (secIdx: number, itemIdx: number) => {
    const updated = sections.map((s, i) => {
      if (i === secIdx) {
        const currentItems = Array.isArray(s.items) ? s.items : [];
        if (currentItems.length <= 1) {
          alert("Each section must have at least 1 list item.");
          return s;
        }
        return { ...s, items: currentItems.filter((_, j) => j !== itemIdx) };
      }
      return s;
    });
    onChange({ sections: updated });
  };

  return (
    <div className="space-y-5">
      {/* Required Header Text */}
      <div>
        <label className="block text-xs font-bold text-slate-800 mb-1">
          Header Text <span className="text-rose-500">*</span>
        </label>
        <input
          type="text"
          value={data.headerText ?? (data as any)?.title ?? ""}
          onChange={(e) => onChange({ headerText: e.target.value })}
          placeholder="e.g. Explore Our Services"
          className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-violet-500/20 text-slate-800"
        />
      </div>

      {/* Required Body Text */}
      <div>
        <label className="block text-xs font-bold text-slate-800 mb-1">
          Body Text <span className="text-rose-500">*</span>
        </label>
        <textarea
          rows={3}
          value={data.bodyText || ""}
          onChange={(e) => onChange({ bodyText: e.target.value })}
          placeholder="Main message description explaining the list options..."
          className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-violet-500/20 text-slate-800 resize-y"
        />
      </div>

      {/* Required Trigger Button Text (Max 20 chars) */}
      <div>
        <label className="block text-xs font-bold text-slate-800 mb-1">
          List Trigger Button Text (Max 20 chars) <span className="text-rose-500">*</span>
        </label>
        <input
          type="text"
          maxLength={20}
          value={data.buttonText || ""}
          onChange={(e) => onChange({ buttonText: e.target.value })}
          placeholder="e.g. Select Option"
          className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-violet-500/20 text-slate-800"
        />
      </div>

      {/* Optional Footer Text */}
      <div>
        <label className="block text-xs font-bold text-slate-800 mb-1">
          Footer Text <span className="text-slate-400 font-normal">(Optional)</span>
        </label>
        <input
          type="text"
          value={data.footerText || ""}
          onChange={(e) => onChange({ footerText: e.target.value })}
          placeholder="e.g. ChatSync Automation"
          className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-violet-500/20 text-slate-800"
        />
      </div>

      {/* Sections and Items Manager */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-xs font-bold text-slate-800">
              Sections & Items <span className="text-rose-500">*</span>
            </span>
            <p className="text-[11px] text-slate-400">At least 1 section required</p>
          </div>
          <button
            type="button"
            onClick={handleAddSection}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 text-slate-700 border border-slate-200 rounded-xl text-xs font-semibold hover:bg-slate-200/80 transition-colors"
          >
            <PlusIcon className="w-3.5 h-3.5" />
            <span>Add Section</span>
          </button>
        </div>

        {sections.map((sec, secIdx) => (
          <div
            key={sec.id || secIdx}
            className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <input
                type="text"
                value={sec.title}
                onChange={(e) => handleUpdateSectionTitle(secIdx, e.target.value)}
                placeholder="Section Title (e.g. Support Services)"
                className="flex-1 font-bold text-xs bg-white border border-slate-200 px-3 py-1.5 rounded-lg text-slate-800"
              />
              <button
                type="button"
                onClick={() => handleRemoveSection(secIdx)}
                className="text-xs text-rose-500 hover:text-rose-700 font-semibold shrink-0"
              >
                Delete Section
              </button>
            </div>

            {/* Items inside section */}
            <div className="space-y-2 pl-2 border-l-2 border-slate-200">
              {(Array.isArray(sec.items) ? sec.items : []).map((item, itemIdx) => (
                <div
                  key={item.id || itemIdx}
                  className="p-2.5 bg-white border border-slate-200/80 rounded-xl space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <input
                      type="text"
                      maxLength={24}
                      value={item.title}
                      onChange={(e) =>
                        handleUpdateItem(secIdx, itemIdx, { title: e.target.value })
                      }
                      placeholder="Item Title (Max 24 chars) *"
                      className="flex-1 text-xs font-semibold bg-slate-50 border border-slate-200 px-2.5 py-1 rounded-md text-slate-800"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveItem(secIdx, itemIdx)}
                      className="text-slate-400 hover:text-rose-600 p-0.5"
                    >
                      ✕
                    </button>
                  </div>

                  <input
                    type="text"
                    maxLength={72}
                    value={item.description || ""}
                    onChange={(e) =>
                      handleUpdateItem(secIdx, itemIdx, { description: e.target.value })
                    }
                    placeholder="Description (Optional, max 72 chars)"
                    className="w-full text-[11px] bg-slate-50 border border-slate-200 px-2.5 py-1 rounded-md text-slate-600"
                  />
                </div>
              ))}

              <button
                type="button"
                onClick={() => handleAddItem(secIdx)}
                className="text-xs font-semibold text-slate-600 hover:text-slate-800 flex items-center gap-1 py-1"
              >
                <PlusIcon className="w-3.5 h-3.5" />
                <span>Add Item</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
