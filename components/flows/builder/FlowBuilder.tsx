"use client";

import React, { useState, useEffect, useCallback, useRef, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ReactFlow,
  Controls,
  Background,
  MiniMap,
  applyNodeChanges,
  applyEdgeChanges,
  addEdge,
  type Connection,
  type NodeChange,
  type EdgeChange,
  BackgroundVariant,
  Panel,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";

import {
  type FlowWithGraph,
  type FlowCanvasNode,
  type FlowCanvasEdge,
  type FlowNodeType,
  type FlowStatus,
  type AnyNodeData,
} from "@/lib/types/flows";
import { nodeTypes } from "./nodes";
import NodeEditorSidebar from "./sidebar/NodeEditorSidebar";
import { saveFlowGraphAction } from "@/app/(dashboard)/flows/actions";
import {
  ZapIcon,
  MessageSquareIcon,
  MousePointerClickIcon,
  ListOrderedIcon,
  ImageIcon,
  VideoIcon,
  FileTextIcon,
  LayersIcon,
  CheckCircleIcon,
  MegaphoneIcon as Megaphone,
} from "./icons";

interface FlowBuilderProps {
  initialData: FlowWithGraph;
  backUrl?: string;
}

export default function FlowBuilder({
  initialData,
  backUrl = "/flows",
}: FlowBuilderProps) {
  const router = useRouter();

  // Flow Metadata State
  const [flowId] = useState(initialData.flow.id);
  const [flowName, setFlowName] = useState(initialData.flow.name);
  const [isEditingName, setIsEditingName] = useState(false);
  const [flowDescription, setFlowDescription] = useState(
    initialData.flow.description || ""
  );
  const [flowStatus, setFlowStatus] = useState<FlowStatus>(initialData.flow.status);

  // Graph State
  const [nodes, setNodes] = useState<FlowCanvasNode[]>(
    Array.isArray(initialData?.nodes) ? initialData.nodes : []
  );
  const [edges, setEdges] = useState<FlowCanvasEdge[]>(
    Array.isArray(initialData?.edges) ? initialData.edges : []
  );
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  // Autosave & Save Status State
  const [autosaveStatus, setAutosaveStatus] = useState<
    "idle" | "pending" | "saved_local" | "saving_cloud" | "saved_cloud" | "error"
  >("idle");
  const [lastSavedTime, setLastSavedTime] = useState<string | null>(null);
  const autosaveTimerRef = useRef<NodeJS.Timeout | null>(null);
  const isInitialMount = useRef(true);

  // Transition for Cloud Save
  const [isCloudSaving, startCloudTransition] = useTransition();

  // LocalStorage Draft Key
  const DRAFT_KEY = `chatsync_flow_draft_${flowId}`;

  // Restore draft from localStorage if available on first load
  useEffect(() => {
    try {
      const savedDraft = localStorage.getItem(DRAFT_KEY);
      if (savedDraft) {
        const parsed = JSON.parse(savedDraft);
        if (parsed && Array.isArray(parsed.nodes) && parsed.nodes.length > 0) {
          const draftTime = parsed.timestamp ? new Date(parsed.timestamp).getTime() : 0;
          const serverTime = new Date(
            initialData?.flow?.updatedAt || initialData?.flow?.createdAt || 0
          ).getTime();

          if (draftTime > serverTime) {
            setNodes(Array.isArray(parsed.nodes) ? parsed.nodes : []);
            setEdges(Array.isArray(parsed.edges) ? parsed.edges : []);
            if (parsed.name) setFlowName(parsed.name);
            if (parsed.description !== undefined) setFlowDescription(parsed.description);
            if (parsed.status) setFlowStatus(parsed.status);
            setAutosaveStatus("saved_local");
            setLastSavedTime(
              new Date(draftTime).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
              })
            );
          }
        }
      }
    } catch (e) {
      console.warn("Failed to restore flow draft from localStorage:", e);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Autosave hook: triggers 5 seconds after any change
  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }

    setAutosaveStatus("pending");

    if (autosaveTimerRef.current) {
      clearTimeout(autosaveTimerRef.current);
    }

    // 5000ms debounced autosave
    autosaveTimerRef.current = setTimeout(() => {
      try {
        const draftPayload = {
          name: flowName,
          description: flowDescription,
          status: flowStatus,
          nodes,
          edges,
          timestamp: new Date().toISOString(),
        };
        localStorage.setItem(DRAFT_KEY, JSON.stringify(draftPayload));
        setAutosaveStatus("saved_local");
        setLastSavedTime(
          new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
          })
        );
      } catch (err) {
        console.error("Autosave error:", err);
        setAutosaveStatus("error");
      }
    }, 5000);

    return () => {
      if (autosaveTimerRef.current) {
        clearTimeout(autosaveTimerRef.current);
      }
    };
  }, [nodes, edges, flowName, flowDescription, flowStatus, DRAFT_KEY]);

  // Handle Cloud Save
  const handleCloudSave = () => {
    setAutosaveStatus("saving_cloud");
    startCloudTransition(async () => {
      const res = await saveFlowGraphAction(flowId, {
        name: flowName,
        description: flowDescription,
        status: flowStatus,
        nodes,
        edges,
      });

      if (res.success) {
        setAutosaveStatus("saved_cloud");
        setLastSavedTime(
          new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
          })
        );
        try {
          localStorage.removeItem(DRAFT_KEY);
        } catch {
          // ignore
        }
        setTimeout(() => setAutosaveStatus("idle"), 3000);
      } else {
        alert(res.error || "Failed to save flow to cloud");
        setAutosaveStatus("error");
      }
    });
  };

  // ReactFlow Node Changes
  const onNodesChange = useCallback((changes: NodeChange[]) => {
    setNodes((nds) => applyNodeChanges(changes, nds) as FlowCanvasNode[]);
  }, []);

  // ReactFlow Edge Changes
  const onEdgesChange = useCallback((changes: EdgeChange[]) => {
    setEdges((eds) => applyEdgeChanges(changes, eds) as FlowCanvasEdge[]);
  }, []);

  // ReactFlow Connect Edge
  const onConnect = useCallback(
    (params: Connection) => {
      const targetNode = nodes.find((n) => n.id === params.target);
      if (targetNode?.type === "start") {
        alert("The Start Node is the trigger and cannot receive incoming connections.");
        return;
      }

      setEdges((eds) =>
        addEdge(
          {
            ...params,
            animated: true,
            data: { conditionType: "default" },
          },
          eds
        ) as FlowCanvasEdge[]
      );
    },
    [nodes]
  );

  // Node Selection Handlers
  const onNodeClick = useCallback((_: React.MouseEvent, node: any) => {
    setSelectedNodeId(node.id);
  }, []);

  const onPaneClick = useCallback(() => {
    setSelectedNodeId(null);
  }, []);

  // Update Data for Selected Node
  const handleUpdateNodeData = useCallback((nodeId: string, newData: AnyNodeData) => {
    setNodes((nds) =>
      nds.map((node) => (node.id === nodeId ? { ...node, data: newData } : node))
    );
  }, []);

  // Delete Node
  const handleDeleteNode = useCallback((nodeId: string) => {
    setNodes((nds) => nds.filter((n) => n.id !== nodeId));
    setEdges((eds) => eds.filter((e) => e.source !== nodeId && e.target !== nodeId));
    setSelectedNodeId(null);
  }, []);

  // Add Node from Palette
  const handleAddNode = (type: FlowNodeType) => {
    const currentNodes = Array.isArray(nodes) ? nodes : [];
    if (type === "start" && currentNodes.some((n) => n.type === "start")) {
      alert("A flow can only have 1 Start Node.");
      return;
    }

    const newNodeId = `node_${type}_${Date.now().toString(36)}`;
    const lastNode = currentNodes[currentNodes.length - 1];
    const newPos = lastNode
      ? { x: lastNode.position.x + 40, y: lastNode.position.y + 120 }
      : { x: 300, y: 200 };

    let initialData: AnyNodeData;
    switch (type) {
      case "start":
        initialData = { triggers: ["hello", "start"] };
        break;
      case "ad_referral":
        initialData = { triggerMode: "all" };
        break;
      case "text_message":
        initialData = { bodyText: "Hello! Thank you for reaching out." };
        break;
      case "image":
        initialData = { caption: "" };
        break;
      case "video":
        initialData = { caption: "" };
        break;
      case "document":
        initialData = { documentName: "Brochure.pdf", caption: "" };
        break;
      case "carousel":
        initialData = {
          bodyText: "Explore our featured options:",
          cards: [
            { id: `c1_${Date.now()}`, description: "Card Option 1", buttonText: "Learn More" },
            { id: `c2_${Date.now()}`, description: "Card Option 2", buttonText: "Learn More" },
          ],
        };
        break;
      case "buttons":
        initialData = {
          headerType: "none",
          bodyText: "Please choose one of the options below:",
          footerText: "Tap a button",
          buttons: [
            { id: `btn_1_${Date.now()}`, label: "Option 1" },
            { id: `btn_2_${Date.now()}`, label: "Option 2" },
            { id: `btn_3_${Date.now()}`, label: "Option 3" },
          ],
        };
        break;
      case "selection_list":
        initialData = {
          headerText: "Main Menu",
          bodyText: "Select an option from the menu list:",
          buttonText: "View Options",
          footerText: "ChatSync Automation",
          sections: [
            {
              id: `sec_1_${Date.now()}`,
              title: "General Options",
              items: [
                { id: `it_1_${Date.now()}`, title: "Item 1", description: "First choice" },
                { id: `it_2_${Date.now()}`, title: "Item 2", description: "Second choice" },
              ],
            },
          ],
        };
        break;
    }

    const newNode: FlowCanvasNode = {
      id: newNodeId,
      type,
      position: newPos,
      data: initialData,
      deletable: type !== "start",
    };

    setNodes((nds) => [...nds, newNode]);
    setSelectedNodeId(newNodeId);
  };

  const selectedNode = nodes.find((n) => n.id === selectedNodeId) || null;
  const hasStartNode = nodes.some((n) => n.type === "start");

  return (
    <div className="flex flex-col h-screen w-full bg-slate-50 text-slate-800 overflow-hidden font-sans select-none">
      {/* ========================================================================= */}
      {/* 1. TOP NAVIGATION & CONTROLS BAR */}
      {/* ========================================================================= */}
      <header className="h-14 bg-white border-b border-slate-200/90 px-4 flex items-center justify-between z-30 shadow-2xs shrink-0">
        {/* Left: Back button & Flow title */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => router.push(backUrl)}
            className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:text-slate-800 bg-slate-100 hover:bg-slate-200/80 rounded-lg transition-colors cursor-pointer"
            title="Back to Flows List"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="w-3.5 h-3.5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            <span>Flows</span>
          </button>

          <div className="h-4 w-[1px] bg-slate-200" />

          {/* Editable Flow Name */}
          {isEditingName ? (
            <input
              type="text"
              autoFocus
              value={flowName}
              onChange={(e) => setFlowName(e.target.value)}
              onBlur={() => setIsEditingName(false)}
              onKeyDown={(e) => {
                if (e.key === "Enter") setIsEditingName(false);
              }}
              className="px-2 py-0.5 text-xs font-bold text-slate-800 bg-slate-100 border border-slate-300 rounded-md focus:outline-hidden focus:ring-1 focus:ring-[#008069]"
            />
          ) : (
            <div
              onClick={() => setIsEditingName(true)}
              className="group flex items-center gap-1.5 cursor-pointer py-0.5 px-1.5 rounded-md hover:bg-slate-100 transition-colors"
              title="Click to rename flow"
            >
              <h1 className="text-xs font-bold text-slate-800 truncate max-w-[200px] sm:max-w-xs">{flowName}</h1>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="w-3 h-3 text-slate-400 group-hover:text-slate-600"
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
            </div>
          )}

          {/* Active / Inactive Status Toggle Pill */}
          <button
            type="button"
            onClick={() => setFlowStatus(flowStatus === "active" ? "inactive" : "active")}
            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold transition-all cursor-pointer ${
              flowStatus === "active"
                ? "bg-emerald-50 text-[#008069] border border-emerald-200"
                : "bg-slate-100 text-slate-500 border border-slate-200"
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                flowStatus === "active" ? "bg-[#008069] animate-pulse" : "bg-slate-400"
              }`}
            />
            <span className="capitalize">{flowStatus}</span>
          </button>
        </div>

        {/* Right: Autosave Status, Node metrics & Save to Cloud Button */}
        <div className="flex items-center gap-3">
          {/* Node and Edge Count Badges */}
          <div className="hidden md:flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
            <span className="bg-slate-100 px-2 py-0.5 rounded-md">
              {(nodes || []).length} {(nodes || []).length === 1 ? "Node" : "Nodes"}
            </span>
            <span className="bg-slate-100 px-2 py-0.5 rounded-md">
              {(edges || []).length} {(edges || []).length === 1 ? "Link" : "Links"}
            </span>
          </div>

          {/* Autosave Status Indicator */}
          <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
            {autosaveStatus === "pending" && (
              <span className="text-amber-600 flex items-center gap-1 text-[11px]">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                Autosaving in 5s...
              </span>
            )}
            {autosaveStatus === "saved_local" && (
              <span className="text-slate-500 flex items-center gap-1 text-[11px]">
                <CheckCircleIcon className="w-3.5 h-3.5 text-[#008069]" />
                Draft saved {lastSavedTime ? `at ${lastSavedTime}` : ""}
              </span>
            )}
            {autosaveStatus === "saving_cloud" && (
              <span className="text-[#008069] font-medium flex items-center gap-1.5 text-[11px]">
                <div className="w-3 h-3 border-2 border-[#008069] border-t-transparent rounded-full animate-spin" />
                Saving to Cloud...
              </span>
            )}
            {autosaveStatus === "saved_cloud" && (
              <span className="text-[#008069] font-semibold flex items-center gap-1 text-[11px]">
                <CheckCircleIcon className="w-3.5 h-3.5 text-[#008069]" />
                Saved to Database
              </span>
            )}
          </div>

          {/* Primary Save Flow Button */}
          <button
            type="button"
            disabled={isCloudSaving}
            onClick={handleCloudSave}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white bg-[#008069] hover:bg-[#006e5a] disabled:opacity-50 shadow-xs transition-all cursor-pointer"
          >
            {isCloudSaving ? (
              <>
                <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                <span>Saving...</span>
              </>
            ) : (
              <>
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="w-3.5 h-3.5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4"
                  />
                </svg>
                <span>Save Flow</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* ========================================================================= */}
      {/* 2. MAIN WORKSPACE: LEFT PALETTE + CANVAS + RIGHT SIDEBAR */}
      {/* ========================================================================= */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* LEFT PALETTE: Node Library */}
        <aside className="w-60 border-r border-slate-200/90 bg-white flex flex-col z-20 shadow-2xs shrink-0 overflow-y-auto p-3.5 space-y-4">
          {/* Triggers Section */}
          <div>
            <span className="text-[10px] font-bold tracking-wider text-slate-400 uppercase px-1">
              Trigger Node
            </span>
            <div className="mt-1.5 space-y-1">
              <button
                type="button"
                disabled={hasStartNode}
                onClick={() => handleAddNode("start")}
                className={`w-full flex items-center justify-between p-2 rounded-lg border text-left transition-all ${
                  hasStartNode
                    ? "bg-slate-50 border-slate-200/80 text-slate-400 cursor-not-allowed opacity-50"
                    : "bg-white border-slate-200 hover:border-emerald-300 hover:bg-emerald-50/30 text-slate-800 cursor-pointer shadow-2xs"
                }`}
              >
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-md bg-emerald-100 text-[#008069] flex items-center justify-center">
                    <ZapIcon className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-slate-800">Start Trigger</p>
                    <p className="text-[10px] text-slate-400">Incoming message</p>
                  </div>
                </div>
                {hasStartNode && (
                  <span className="text-[9px] font-semibold bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded">
                    Added
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => handleAddNode("ad_referral")}
                className="w-full flex items-center justify-between p-2 rounded-lg border border-slate-200 bg-white hover:border-indigo-300 hover:bg-indigo-50/40 text-slate-800 text-left transition-all cursor-pointer shadow-2xs"
              >
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-md bg-indigo-100 text-indigo-700 flex items-center justify-center">
                    <Megaphone className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-slate-800">On Ad Referral</p>
                    <p className="text-[10px] text-slate-400">WhatsApp Ad Click</p>
                  </div>
                </div>
                <span className="text-slate-400 text-xs font-bold">+</span>
              </button>
            </div>
          </div>

          {/* Messages Section */}
          <div>
            <span className="text-[10px] font-bold tracking-wider text-slate-400 uppercase px-1">
              Message Nodes
            </span>
            <div className="mt-1.5 space-y-1">
              <button
                type="button"
                onClick={() => handleAddNode("text_message")}
                className="w-full flex items-center gap-2 p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 text-slate-800 text-left transition-all cursor-pointer shadow-2xs"
              >
                <div className="w-6 h-6 rounded-md bg-sky-100 text-sky-700 flex items-center justify-center">
                  <MessageSquareIcon className="w-3.5 h-3.5" />
                </div>
                <div>
                  <p className="text-xs font-semibold">Text Message</p>
                  <p className="text-[10px] text-slate-400">Standard message reply</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleAddNode("buttons")}
                className="w-full flex items-center gap-2 p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 text-slate-800 text-left transition-all cursor-pointer shadow-2xs"
              >
                <div className="w-6 h-6 rounded-md bg-teal-100 text-teal-700 flex items-center justify-center">
                  <MousePointerClickIcon className="w-3.5 h-3.5" />
                </div>
                <div>
                  <p className="text-xs font-semibold">Choice Buttons</p>
                  <p className="text-[10px] text-slate-400">3 Branching buttons</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleAddNode("selection_list")}
                className="w-full flex items-center gap-2 p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 text-slate-800 text-left transition-all cursor-pointer shadow-2xs"
              >
                <div className="w-6 h-6 rounded-md bg-violet-100 text-violet-700 flex items-center justify-center">
                  <ListOrderedIcon className="w-3.5 h-3.5" />
                </div>
                <div>
                  <p className="text-xs font-semibold">Selection List</p>
                  <p className="text-[10px] text-slate-400">Interactive menu sections</p>
                </div>
              </button>
            </div>
          </div>

          {/* Media Section */}
          <div>
            <span className="text-[10px] font-bold tracking-wider text-slate-400 uppercase px-1">
              Media Nodes
            </span>
            <div className="mt-1.5 space-y-1">
              <button
                type="button"
                onClick={() => handleAddNode("image")}
                className="w-full flex items-center gap-2 p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-left transition-all cursor-pointer shadow-2xs"
              >
                <div className="w-6 h-6 rounded-md bg-amber-100 text-amber-700 flex items-center justify-center">
                  <ImageIcon className="w-3.5 h-3.5" />
                </div>
                <div>
                  <p className="text-xs font-semibold">Image</p>
                  <p className="text-[10px] text-slate-400">Photo with caption</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleAddNode("video")}
                className="w-full flex items-center gap-2 p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-left transition-all cursor-pointer shadow-2xs"
              >
                <div className="w-6 h-6 rounded-md bg-purple-100 text-purple-700 flex items-center justify-center">
                  <VideoIcon className="w-3.5 h-3.5" />
                </div>
                <div>
                  <p className="text-xs font-semibold">Video</p>
                  <p className="text-[10px] text-slate-400">Video clip with caption</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleAddNode("document")}
                className="w-full flex items-center gap-2 p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-left transition-all cursor-pointer shadow-2xs"
              >
                <div className="w-6 h-6 rounded-md bg-rose-100 text-rose-700 flex items-center justify-center">
                  <FileTextIcon className="w-3.5 h-3.5" />
                </div>
                <div>
                  <p className="text-xs font-semibold">Document</p>
                  <p className="text-[10px] text-slate-400">PDF / file with name</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleAddNode("carousel")}
                className="w-full flex items-center gap-2 p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-left transition-all cursor-pointer shadow-2xs"
              >
                <div className="w-6 h-6 rounded-md bg-indigo-100 text-indigo-700 flex items-center justify-center">
                  <LayersIcon className="w-3.5 h-3.5" />
                </div>
                <div>
                  <p className="text-xs font-semibold">Carousel</p>
                  <p className="text-[10px] text-slate-400">Multiple image cards</p>
                </div>
              </button>
            </div>
          </div>
        </aside>

        {/* CENTER: ReactFlow Canvas */}
        <div className="flex-1 h-full relative bg-slate-50/70">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onNodeClick={onNodeClick}
            onPaneClick={onPaneClick}
            fitView
            fitViewOptions={{ padding: 0.2 }}
            defaultEdgeOptions={{
              type: "smoothstep",
              animated: true,
              style: { stroke: "#008069", strokeWidth: 2 },
            }}
          >
            <Background variant={BackgroundVariant.Dots} gap={20} size={1} color="#cbd5e1" />
            <Controls className="!bg-white !border-slate-200 !shadow-xs !rounded-lg overflow-hidden" />
            <MiniMap
              zoomable
              pannable
              className="!bg-white !border !border-slate-200 !shadow-xs !rounded-lg"
              nodeColor={(n) => {
                if (n.type === "start") return "#008069";
                if (n.type === "text_message") return "#0ea5e9";
                if (n.type === "buttons") return "#0d9488";
                if (n.type === "selection_list") return "#7c3aed";
                if (n.type === "carousel") return "#4f46e5";
                if (n.type === "image") return "#f59e0b";
                if (n.type === "video") return "#9333ea";
                if (n.type === "document") return "#e11d48";
                return "#64748b";
              }}
            />

            {/* Canvas Hint */}
            <Panel position="top-right" className="bg-white/90 backdrop-blur-xs border border-slate-200 px-3 py-1.5 rounded-lg shadow-2xs text-[11px] text-slate-500 pointer-events-none">
              <span className="font-semibold text-slate-700">Canvas:</span> Click any node to open properties. Drag dots to connect next steps.
            </Panel>
          </ReactFlow>
        </div>

        {/* RIGHT SIDEBAR: Node Properties Editor */}
        {selectedNode && (
          <NodeEditorSidebar
            node={selectedNode}
            onUpdateNodeData={handleUpdateNodeData}
            onDeleteNode={handleDeleteNode}
            onClose={() => setSelectedNodeId(null)}
          />
        )}
      </div>
    </div>
  );
}
