import { requirePermission } from "@/lib/auth";
import { getBusinessCredentialsByUserId } from "@/lib/db/queries/business-credentials";
import { getFlowsByUserId } from "@/lib/db/queries/flows";
import DashboardLayout from "@/components/DashboardLayout";
import FlowsListClient from "@/components/flows/FlowsListClient";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function FlowsPage() {
  const { user, tenantUserId } = await requirePermission("flows");
  const credential = await getBusinessCredentialsByUserId(tenantUserId);

  // Fetch initial flows list (page 1, 9 items)
  const initialFlows = await getFlowsByUserId(tenantUserId, {
    page: 1,
    limit: 9,
  });

  return (
    <DashboardLayout
      user={user}
      credential={credential}
      title="Automation Flows"
      subtitle="Create and manage automated conversational flows and interactive customer journeys for WhatsApp"
    >
      <FlowsListClient initialData={initialFlows} />
    </DashboardLayout>
  );
}
