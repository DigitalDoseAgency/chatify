import { requireBusiness } from "@/lib/auth";
import { getBusinessCredentialsByUserId } from "@/lib/db/queries/business-credentials";
import { getUserPlanWithUsage, getActivePublicPlans } from "@/lib/db/queries/plans";
import DashboardLayout from "@/components/DashboardLayout";
import UserPlansClient from "@/components/plans/UserPlansClient";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function UserPlansPage() {
  const user = await requireBusiness();

  // Load business credentials, active plan with live usage metrics, and all public tiers in parallel
  const [credential, userPlanData, availablePlans] = await Promise.all([
    getBusinessCredentialsByUserId(user.id),
    getUserPlanWithUsage(user.id),
    getActivePublicPlans(),
  ]);

  return (
    <DashboardLayout
      user={user}
      credential={credential}
      title="Plans & Subscriptions"
      subtitle="Overview of your active subscription plan, resource capacities, and messaging quotas"
      allowDisconnected={true}
    >
      <UserPlansClient
        initialActivePlan={userPlanData.activePlan}
        initialUsage={userPlanData.usage}
        availablePlans={availablePlans}
      />
    </DashboardLayout>
  );
}
