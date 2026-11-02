import { Metadata } from "next";
import { getCurrentUser } from "@/lib/auth";
import LandingHeader from "@/components/landing/LandingHeader";
import LandingFooter from "@/components/landing/LandingFooter";
import { FeaturesView } from "./_components/features-view";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Features - Chatify WhatsApp Cloud API & Marketing SaaS",
  description:
    "Explore enterprise WhatsApp Business features: Bulk Broadcasts, Multi-Agent Shared Live Inbox, WhatsApp Commerce Catalog, No-Code Bot Flows, and Direct Meta Cloud API with 0% Markup.",
};

export default async function FeaturesPage() {
  const user = await getCurrentUser();
  const dashboardHref = user?.role === "agent" ? "/agent" : "/dashboard";

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900 selection:bg-emerald-500 selection:text-white">
      {/* Header with active Features underline indicator */}
      <LandingHeader user={user} dashboardHref={dashboardHref} />

      {/* Main Content Area */}
      <main className="flex-1 pt-24 sm:pt-28">
        <FeaturesView />
      </main>

      {/* Footer */}
      <LandingFooter />
    </div>
  );
}
