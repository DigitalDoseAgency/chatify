import { Metadata } from "next";
import { getCurrentUser } from "@/lib/auth";
import { getActivePublicPlans } from "@/lib/db/queries/plans";
import LandingHeader from "@/components/landing/LandingHeader";
import LandingHero from "@/components/landing/LandingHero";
import LandingFeatures from "@/components/landing/LandingFeatures";
import LandingComparison from "@/components/landing/LandingComparison";
import LandingHowItWorks from "@/components/landing/LandingHowItWorks";
import LandingPricing from "@/components/landing/LandingPricing";
import LandingFaq from "@/components/landing/LandingFaq";
import LandingCta from "@/components/landing/LandingCta";
import LandingFooter from "@/components/landing/LandingFooter";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Chatify - Enterprise WhatsApp Business Cloud API Portal",
  description:
    "Scale customer conversations on official WhatsApp Cloud API with zero message markup. Broadcast campaigns, multi-agent shared live chat, visual flow builder, and automated commerce.",
};

export default async function HomePage() {
  const [user, publicPlans] = await Promise.all([
    getCurrentUser(),
    getActivePublicPlans().catch(() => []),
  ]);

  const dashboardHref =
    user?.role === "agent"
      ? "/agent"
      : "/dashboard";

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900 selection:bg-emerald-500 selection:text-white">
      {/* Dynamic Header with Login vs Dashboard CTA */}
      <LandingHeader user={user} dashboardHref={dashboardHref} />

      {/* Main Content Sections */}
      <main className="flex-1">
        <LandingHero user={user} dashboardHref={dashboardHref} />
        <LandingFeatures />
        <LandingComparison />
        <LandingHowItWorks />
        <LandingPricing user={user} dashboardHref={dashboardHref} initialPlans={publicPlans} />
        <LandingFaq />
        <LandingCta user={user} dashboardHref={dashboardHref} />
      </main>

      {/* Footer */}
      <LandingFooter />
    </div>
  );
}
