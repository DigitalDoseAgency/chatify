import { Suspense } from "react";
import { requireBusiness } from "@/lib/auth";
import { getBusinessCredentialsByUserId } from "@/lib/db/queries/business-credentials";
import { getUserPlanWithUsage, getActivePublicPlans } from "@/lib/db/queries/plans";
import {
  getSubscriptionByUserId,
  getUserInvoices,
  getUserPlanActivities,
} from "@/lib/db/queries/subscriptions";
import DashboardLayout from "@/components/DashboardLayout";
import UserPlansClient from "@/components/plans/UserPlansClient";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function UserPlansPage() {
  const user = await requireBusiness({ allowExpiredTrial: true });

  // Load business credentials, active plan with live usage metrics, public tiers, subscription, invoice history, and plan activities
  const [credential, userPlanData, availablePlans, subscription, invoices, activities] =
    await Promise.all([
      getBusinessCredentialsByUserId(user.id),
      getUserPlanWithUsage(user.id),
      getActivePublicPlans(),
      getSubscriptionByUserId(user.id),
      getUserInvoices(user.id),
      getUserPlanActivities(user.id),
    ]);

  return (
    <DashboardLayout
      user={user}
      credential={credential}
      title="Plans & Subscriptions"
      subtitle="Overview of your active subscription plan, resource capacities, and messaging quotas"
      allowDisconnected={true}
    >
      <Suspense
        fallback={
          <div className="flex items-center justify-center p-12">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-emerald-600 border-t-transparent" />
          </div>
        }
      >
        <UserPlansClient
          initialActivePlan={userPlanData.activePlan}
          initialUsage={userPlanData.usage}
          availablePlans={availablePlans}
          initialSubscription={subscription?.subscription || null}
          initialInvoices={invoices}
          initialActivities={activities}
          currentUser={{
            id: user.id,
            username: user.username,
            email: user.email,
            businessName: user.username,
          }}
        />
      </Suspense>
    </DashboardLayout>
  );
}
