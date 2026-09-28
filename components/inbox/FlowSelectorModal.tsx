"use client";

import React, { useState, useEffect } from "react";
import { ConversationItemData } from "./types";
import {
  LightningIcon,
  XMarkIcon,
  SearchIcon,
  ExclamationTriangleIcon,
} from "./icons";

interface FlowItem {
  id: string;
  name: string;
  description?: string | null;
  status: "draft" | "active" | "archived";
  nodeCount: number;
  edgeCount: number;
  triggers: string[];
  updatedAt?: string | Date | null;
}

interface FlowDetails {
  flow: FlowItem;
  nodes: Array<{
    id: string;
    nodeType: string;
    content: any;
  }>;
}

interface FlowSelectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  conversation: ConversationItemData;
  onFlowStarted?: () => void;
}

export const FlowSelectorModal: React.FC<FlowSelectorModalProps> = ({
  isOpen,
  onClose,
  conversation,
  onFlowStarted,
}) => {
  const [flows, setFlows] = useState<FlowItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedFlowId, setSelectedFlowId] = useState<string | null>(null);
  const [flowDetails, setFlowDetails] = useState<FlowDetails | null>(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Fetch tenant flows when modal opens
  useEffect(() => {
    if (!isOpen) {
      setSelectedFlowId(null);
      setFlowDetails(null);
      setError(null);
      return;
    }

    let isMounted = true;
    const fetchFlows = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch("/api/flows?status=active&limit=50");
        const json = await res.json();
        if (isMounted) {
          if (json.flows) {
            setFlows(json.flows);
            if (json.flows.length > 0) {
              setSelectedFlowId(json.flows[0].id);
            }
          } else {
            setError(json.error || "Failed to load flows");
          }
        }
      } catch (err: any) {
        if (isMounted) {
          setError(err.message || "Failed to load flows");
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchFlows();

    return () => {
      isMounted = false;
    };
  }, [isOpen]);

  // Fetch details for selected flow
  useEffect(() => {
    if (!selectedFlowId) {
      setFlowDetails(null);
      return;
    }

    let isMounted = true;
    const fetchDetails = async () => {
      setLoadingDetails(true);
      try {
        const res = await fetch(`/api/flows/${selectedFlowId}`);
        const json = await res.json();
        if (isMounted && json && json.flow) {
          setFlowDetails(json);
        }
      } catch {
        // Silently ignore detail fetch errors
      } finally {
        if (isMounted) setLoadingDetails(false);
      }
    };

    fetchDetails();

    return () => {
      isMounted = false;
    };
  }, [selectedFlowId]);

  // Handle starting the selected flow
  const handleStartFlow = async () => {
    if (!selectedFlowId || starting) return;

    setStarting(true);
    setError(null);

    try {
      const res = await fetch("/api/flows/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId: conversation.id,
          flowId: selectedFlowId,
        }),
      });

      const json = await res.json();

      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to trigger flow");
      }

      onClose();
      if (onFlowStarted) {
        onFlowStarted();
      }
    } catch (err: any) {
      setError(err.message || "An error occurred starting the flow");
    } finally {
      setStarting(false);
    }
  };

  if (!isOpen) return null;

  const filteredFlows = flows.filter(
    (f) =>
      f.name.toLowerCase().includes(search.toLowerCase()) ||
      (f.description && f.description.toLowerCase().includes(search.toLowerCase())) ||
      f.triggers.some((t) => t.toLowerCase().includes(search.toLowerCase()))
  );

  const selectedFlow = flows.find((f) => f.id === selectedFlowId);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-3xl max-h-[85vh] flex flex-col overflow-hidden animate-in zoom-in-95">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <LightningIcon className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Trigger WhatsApp Flow</h2>
              <p className="text-xs text-slate-500">
                Initiate an automated conversation flow for{" "}
                <span className="font-semibold text-slate-700">
                  {conversation.contactName || conversation.customerPhoneNumber}
                </span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 flex items-center justify-center cursor-pointer transition-colors"
          >
            <XMarkIcon className="w-4 h-4" />
          </button>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="mx-6 mt-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError(null)}
              className="text-rose-600 hover:text-rose-800 p-1 cursor-pointer transition-colors"
            >
              <XMarkIcon className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Content Area */}
        <div className="flex-1 overflow-hidden grid grid-cols-1 md:grid-cols-12 min-h-0">
          {/* Left Column: Flow List & Search */}
          <div className="md:col-span-6 border-r border-slate-100 flex flex-col p-4 overflow-hidden">
            {/* Search */}
            <div className="relative mb-3">
              <input
                type="text"
                placeholder="Search flows by name or trigger..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full text-xs pl-8 pr-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
              />
              <div className="absolute left-2.5 top-2.5 text-slate-400 pointer-events-none">
                <SearchIcon className="w-4 h-4" />
              </div>
            </div>

            {/* List */}
            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {loading ? (
                <div className="py-12 flex flex-col items-center justify-center text-slate-400 text-xs">
                  <div className="w-6 h-6 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin mb-2" />
                  <span>Loading active flows...</span>
                </div>
              ) : filteredFlows.length === 0 ? (
                <div className="py-12 text-center text-slate-400 text-xs">
                  {flows.length === 0
                    ? "No active flows found. Create and publish flows in the Flows Builder first."
                    : "No matching flows found."}
                </div>
              ) : (
                filteredFlows.map((flow) => {
                  const isSelected = flow.id === selectedFlowId;
                  return (
                    <div
                      key={flow.id}
                      onClick={() => setSelectedFlowId(flow.id)}
                      className={`p-3 rounded-xl border transition-all cursor-pointer ${
                        isSelected
                          ? "bg-emerald-50/70 border-emerald-300 ring-1 ring-emerald-400/30"
                          : "bg-white border-slate-200/80 hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 mb-1">
                        <h4 className="text-xs font-bold text-slate-800 truncate">{flow.name}</h4>
                        <span className="shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                          {flow.nodeCount} {flow.nodeCount === 1 ? "step" : "steps"}
                        </span>
                      </div>

                      {flow.description && (
                        <p className="text-[11px] text-slate-500 line-clamp-2 mb-2">
                          {flow.description}
                        </p>
                      )}

                      {flow.triggers && flow.triggers.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1">
                          {flow.triggers.slice(0, 3).map((t, idx) => (
                            <span
                              key={idx}
                              className="text-[9px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded font-mono"
                            >
                              #{t}
                            </span>
                          ))}
                          {flow.triggers.length > 3 && (
                            <span className="text-[9px] text-slate-400">
                              +{flow.triggers.length - 3}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Column: Flow Preview */}
          <div className="md:col-span-6 p-4 flex flex-col bg-slate-50/40 overflow-y-auto">
            {selectedFlow ? (
              <div className="space-y-4">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="text-sm font-bold text-slate-900">{selectedFlow.name}</h3>
                    <span className="text-[10px] font-semibold uppercase tracking-wider bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded">
                      Active
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {selectedFlow.description || "No description provided."}
                  </p>
                </div>

                {/* Triggers */}
                {selectedFlow.triggers && selectedFlow.triggers.length > 0 && (
                  <div>
                    <h5 className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                      Keyword Triggers
                    </h5>
                    <div className="flex flex-wrap gap-1">
                      {selectedFlow.triggers.map((trig, idx) => (
                        <span
                          key={idx}
                          className="text-[11px] font-mono bg-white border border-slate-200 text-slate-700 px-2 py-0.5 rounded-md shadow-2xs"
                        >
                          {trig}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Nodes Preview */}
                <div>
                  <h5 className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">
                    Sequence Preview
                  </h5>
                  {loadingDetails ? (
                    <div className="text-xs text-slate-400 py-4 flex items-center gap-2">
                      <div className="w-4 h-4 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin" />
                      Loading structure...
                    </div>
                  ) : flowDetails?.nodes ? (
                    <div className="space-y-2">
                      {flowDetails.nodes
                        .filter((n) => n.nodeType !== "start")
                        .slice(0, 4)
                        .map((node, i) => (
                          <div
                            key={node.id}
                            className="bg-white p-2.5 rounded-xl border border-slate-200/80 shadow-2xs text-xs"
                          >
                            <div className="flex items-center gap-1.5 text-slate-500 text-[10px] font-semibold uppercase tracking-wider mb-1">
                              <span>Step {i + 1}:</span>
                              <span className="text-emerald-700">{node.nodeType}</span>
                            </div>
                            <div className="text-slate-800 text-[11px] line-clamp-2">
                              {node.content?.text ||
                                node.content?.body ||
                                node.content?.message ||
                                (node.content?.buttons
                                  ? `Interactive Buttons: ${node.content.buttons
                                      .map((b: any) => b.title)
                                      .join(", ")}`
                                  : "Action Step")}
                            </div>
                          </div>
                        ))}
                      {flowDetails.nodes.filter((n) => n.nodeType !== "start").length > 4 && (
                        <div className="text-[10px] text-center text-slate-400 italic">
                          +{flowDetails.nodes.filter((n) => n.nodeType !== "start").length - 4} more
                          steps in flow
                        </div>
                      )}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400">Preview details unavailable.</p>
                  )}
                </div>

                {/* Notice */}
                <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-[11px] text-amber-800 flex items-start gap-2">
                  <ExclamationTriangleIcon className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>Starting this flow sends the initial step to WhatsApp and registers a stateful session for this customer.</span>
                </div>
              </div>
            ) : (
              <div className="h-full flex items-center justify-center text-slate-400 text-xs">
                Select a flow from the list to preview
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-slate-100 flex items-center justify-between bg-slate-50/50">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
          >
            Cancel
          </button>

          <button
            type="button"
            disabled={!selectedFlowId || starting}
            onClick={handleStartFlow}
            className="px-5 py-2 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-xl shadow-xs transition-all flex items-center gap-2 cursor-pointer active:scale-95"
          >
            {starting ? (
              <>
                <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                <span>Triggering Flow...</span>
              </>
            ) : (
              <>
                <LightningIcon className="w-3.5 h-3.5" />
                <span>Start Flow Session</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
