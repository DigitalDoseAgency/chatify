"use client";

import React, { useState, useEffect } from "react";
import { BookDemoModal } from "@/components/landing/BookDemoModal";
import { BusinessSolutionsSection } from "./business-solutions-section";
import { BusinessGoalsSection } from "./business-goals-section";
import { IndustrySolutionsSection } from "./industry-solutions-section";
import { PlatformCapabilitiesSection } from "./platform-capabilities-section";
import { FinalCTASection } from "./final-cta-section";

interface SolutionsViewProps {
  initialTab?: string;
}

export function SolutionsView({ initialTab }: SolutionsViewProps) {
  const [isDemoModalOpen, setIsDemoModalOpen] = useState(false);

  // Handle URL tab navigation (e.g., /solutions?tab=marketing or ?tab=healthcare)
  useEffect(() => {
    if (!initialTab) return;

    const timer = setTimeout(() => {
      // Map tabs to section IDs or goal IDs
      const tabTargetMap: Record<string, string> = {
        marketing: "goal-engage",
        sales: "goal-leads",
        support: "goal-cx",
        "e-commerce": "industry-solutions",
        healthcare: "industry-solutions",
        "e-learning": "industry-solutions",
        "marketing-agency": "industry-solutions",
      };

      const targetId = tabTargetMap[initialTab.toLowerCase()] || "business-solutions";
      const targetElement = document.getElementById(targetId);
      if (targetElement) {
        targetElement.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }, 150);

    return () => clearTimeout(timer);
  }, [initialTab]);

  return (
    <div className="w-full">
      {/* Section 2: Business Solutions (6 Core Pillars) */}
      <BusinessSolutionsSection />

      {/* Section 3: Solutions Based on Business Goals (Alternating Layout) */}
      <BusinessGoalsSection onOpenDemoModal={() => setIsDemoModalOpen(true)} />

      {/* Section 4: Industry-Specific Solutions */}
      <IndustrySolutionsSection onOpenDemoModal={() => setIsDemoModalOpen(true)} />

      {/* Section 5: Platform Capabilities (10 Capabilities Grid) */}
      <PlatformCapabilitiesSection />

      {/* Section 6: Final CTA Section */}
      <FinalCTASection onOpenDemoModal={() => setIsDemoModalOpen(true)} />

      {/* Interactive Book a Demo Modal */}
      <BookDemoModal
        isOpen={isDemoModalOpen}
        onClose={() => setIsDemoModalOpen(false)}
      />
    </div>
  );
}
