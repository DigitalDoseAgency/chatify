import { Metadata } from "next";
import { getCurrentUser } from "@/lib/auth";
import { getActivePlans } from "@/lib/db/queries/plans";
import LandingHeader from "@/components/landing/LandingHeader";
import LandingFooter from "@/components/landing/LandingFooter";
import { PricingView } from "./_components/pricing-view";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Pricing Plans - Chatify WhatsApp Cloud API",
  description:
    "Simple, transparent pricing plans with zero hidden fees. Choose the right plan for your business and scale on WhatsApp.",
};

export default async function PricingPage() {
  const [user, activePlans] = await Promise.all([
    getCurrentUser(),
    getActivePlans().catch(() => []),
  ]);
  const dashboardHref = user?.role === "agent" ? "/agent" : "/dashboard";

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900 selection:bg-emerald-500 selection:text-white">
      {/* Header with active Pricing indicator */}
      <LandingHeader user={user} dashboardHref={dashboardHref} />

      {/* Main Content */}
      <main className="flex-1 pt-24 sm:pt-28">
        <PricingView plans={activePlans} />
      </main>

      {/* Footer */}
      <LandingFooter />
    </div>
  );
}
