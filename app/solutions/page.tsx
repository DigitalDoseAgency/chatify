import { Suspense } from "react";
import { Metadata } from "next";
import { getCurrentUser } from "@/lib/auth";
import LandingHeader from "@/components/landing/LandingHeader";
import LandingFooter from "@/components/landing/LandingFooter";
import { SolutionsView } from "./_components/solutions-view";
import { SolutionsViewSkeleton } from "./_skeletons/solutions-view-skeleton";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Solutions - Chatify WhatsApp Cloud API",
  description:
    "Tailored WhatsApp SaaS solutions for Marketing, Sales, Customer Support, E-Commerce, Healthcare, Education, and Marketing Agencies.",
};

type SolutionsPageProps = {
  searchParams?: Promise<{ tab?: string }>;
};

export default async function SolutionsPage({ searchParams }: SolutionsPageProps) {
  const [user, resolvedParams] = await Promise.all([
    getCurrentUser(),
    searchParams ? searchParams : Promise.resolve(undefined),
  ]);

  const dashboardHref = user?.role === "agent" ? "/agent" : "/dashboard";
  const initialTab = resolvedParams?.tab;

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900 selection:bg-emerald-500 selection:text-white">
      {/* Header */}
      <LandingHeader user={user} dashboardHref={dashboardHref} />

      {/* Main Content */}
      <main className="flex-1 pt-28 pb-16 sm:pt-36 sm:pb-24">
        <Suspense fallback={<SolutionsViewSkeleton />}>
          <SolutionsView initialTab={initialTab} />
        </Suspense>
      </main>

      {/* Footer */}
      <LandingFooter />
    </div>
  );
}
