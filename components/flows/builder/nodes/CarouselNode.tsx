"use client";

import React, { memo } from "react";
import Image from "next/image";
import { Handle, Position, type NodeProps } from "@xyflow/react";
import { type CarouselNodeData } from "@/lib/types/flows";
import { LayersIcon } from "../icons";

function CarouselNode({ data, selected }: NodeProps) {
  const nodeData = (data || {}) as unknown as CarouselNodeData;
  const bodyText = nodeData.bodyText || "";
  const cards = Array.isArray(nodeData.cards) ? nodeData.cards : [];

  return (
    <div
      className={`w-80 rounded-xl bg-white border transition-all duration-200 shadow-xs ${
        selected
          ? "border-indigo-500 ring-2 ring-indigo-500/20 shadow-md"
          : "border-slate-200/90 hover:border-slate-300 hover:shadow-xs"
      }`}
    >
      {/* Target Handle (Incoming) */}
      <Handle
        type="target"
        position={Position.Top}
        className="!w-3 !h-3 !bg-indigo-500 !border-2 !border-white !rounded-full !top-[-6px] hover:scale-125 transition-transform shadow-xs"
      />

      {/* Node Header */}
      <div className="flex items-center justify-between px-3.5 py-2.5 bg-slate-50/80 border-b border-slate-100 rounded-t-xl">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-md bg-indigo-600 text-white flex items-center justify-center shadow-2xs">
            <LayersIcon className="w-3.5 h-3.5 stroke-[2.5]" />
          </div>
          <span className="text-xs font-semibold text-slate-800">Carousel</span>
        </div>
        <span className="text-[10px] font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
          {cards.length} Cards
        </span>
      </div>

      {/* Node Body */}
      <div className="p-3.5 space-y-2.5">
        {bodyText ? (
          <p className="text-xs text-slate-700 bg-slate-50 border border-slate-200/80 p-2 rounded-lg line-clamp-2 leading-relaxed">
            {bodyText}
          </p>
        ) : (
          <p className="text-xs text-slate-400 italic">No body text set</p>
        )}

        {cards.length === 0 ? (
          <div className="p-4 rounded-lg border border-dashed border-slate-200 text-center text-xs text-slate-400 bg-slate-50/50 flex flex-col items-center gap-1.5">
            <LayersIcon className="w-5 h-5 text-slate-300 stroke-[1.5]" />
            <span>Add carousel cards (min 2)</span>
          </div>
        ) : (
          <div className="flex gap-2 overflow-x-auto pb-1 max-w-full">
            {cards.slice(0, 3).map((card, idx) => {
              const cardImgUrl = card.filename
                ? `/api/medias/${card.filename}`
                : card.mediaUrl;
              return (
                <div
                  key={card.id || idx}
                  className="w-24 shrink-0 rounded-lg border border-slate-200 bg-slate-50 overflow-hidden flex flex-col"
                >
                  <div className="relative h-14 w-full bg-slate-200">
                    {cardImgUrl ? (
                      <Image
                        src={cardImgUrl}
                        alt="Card"
                        fill
                        sizes="96px"
                        className="object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[10px] text-slate-400">
                        No image
                      </div>
                    )}
                  </div>
                  <div className="p-1.5 text-[10px] text-slate-600 truncate">
                    {card.description || `Card #${idx + 1}`}
                  </div>
                </div>
              );
            })}
            {cards.length > 3 && (
              <div className="w-12 shrink-0 rounded-lg border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center text-xs font-semibold text-slate-500">
                +{cards.length - 3}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Terminal Node - No Source Handles */}
    </div>
  );
}

export default memo(CarouselNode);
