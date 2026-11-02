import { Metadata } from "next";
import { getCurrentUser } from "@/lib/auth";
import LandingHeader from "@/components/landing/LandingHeader";
import LandingFooter from "@/components/landing/LandingFooter";
import { OnboardingView } from "./_components/onboarding-view";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "WhatsApp Cloud API Onboarding Guide - Chatify",
  description:
    "Step-by-step official onboarding guide to connect your phone number, configure Meta billing, verify your Business Manager, and scale customer messaging on WhatsApp.",
};

export default async function OnboardingPage() {
  const user = await getCurrentUser();
  const dashboardHref = user?.role === "agent" ? "/agent" : "/dashboard";

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900 selection:bg-emerald-500 selection:text-white">
      {/* Header with active Onboarding indicator */}
      <LandingHeader user={user} dashboardHref={dashboardHref} />

      {/* Main Content Area */}
      <main className="flex-1 pt-24 sm:pt-28">
        <OnboardingView />
      </main>

      {/* Footer */}
      <LandingFooter />
    </div>
  );
}
