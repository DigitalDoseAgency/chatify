"use client";

import React, { Suspense, useCallback } from "react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import PrototypeSwitcher, {
  type VariantKey,
  VARIANTS,
} from "./PrototypeSwitcher";
import VariantA from "./VariantA";
import VariantB from "./VariantB";
import VariantC from "./VariantC";
import VariantD from "./VariantD";
import VariantE from "./VariantE";

function SmsPrototypeInner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const rawVariant = searchParams?.get("variant")?.toUpperCase() as VariantKey | null;
  const currentVariant: VariantKey =
    rawVariant && ["A", "B", "C", "D", "E"].includes(rawVariant)
      ? rawVariant
      : "A";

  const handleSelectVariant = useCallback(
    (key: VariantKey) => {
      const params = new URLSearchParams(searchParams ? searchParams.toString() : "");
      params.set("variant", key);
      const newUrl = `${pathname}?${params.toString()}`;
      
      // Update history smoothly without full server re-render
      if (typeof window !== "undefined") {
        window.history.replaceState(null, "", newUrl);
      }
      router.replace(newUrl, { scroll: false });
    },
    [searchParams, pathname, router]
  );

  return (
    <div className="relative min-h-[85vh]">
      {/* Dynamic Subtree Rendering Based on Selected UI Paradigm */}
      {currentVariant === "A" && <VariantA />}
      {currentVariant === "B" && <VariantB />}
      {currentVariant === "C" && <VariantC />}
      {currentVariant === "D" && <VariantD />}
      {currentVariant === "E" && <VariantE />}

      {/* Floating Bottom Navigation Bar */}
      <PrototypeSwitcher
        currentVariant={currentVariant}
        onSelectVariant={handleSelectVariant}
      />
    </div>
  );
}

export default function SmsPrototypeClient() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-slate-500 animate-pulse text-sm">
          Loading SMS Integration Prototype...
        </div>
      }
    >
      <SmsPrototypeInner />
    </Suspense>
  );
}
