"use client";

import React, { useState } from "react";
import { BookDemoModal } from "./BookDemoModal";

export interface BookDemoButtonProps {
  className?: string;
  children?: React.ReactNode;
}

export function BookDemoButton({
  className = "inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full text-sm font-semibold text-slate-700 bg-white border border-slate-200/90 hover:bg-slate-50 transition-colors shadow-2xs cursor-pointer active:scale-[0.98]",
  children = <span>Book Demo</span>,
}: BookDemoButtonProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className={className}
      >
        {children}
      </button>

      <BookDemoModal isOpen={isOpen} onClose={() => setIsOpen(false)} />
    </>
  );
}

