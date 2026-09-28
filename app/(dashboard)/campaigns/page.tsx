import { requirePermission } from "@/lib/auth";
import { getBusinessCredentialsByUserId } from "@/lib/db/queries/business-credentials";
import { getUserCampaignsWithStats } from "@/lib/db/queries/campaigns";
import { getContactsByUserId } from "@/lib/db/queries/contacts";
import DashboardLayout from "@/components/DashboardLayout";
import CampaignsClient from "@/components/campaigns/CampaignsClient";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function CampaignsPage() {
  const { user, tenantUserId } = await requirePermission("campaigns");
  const [credential, campaignsList, contactsList] = await Promise.all([
    getBusinessCredentialsByUserId(tenantUserId),
    getUserCampaignsWithStats(tenantUserId),
    getContactsByUserId(tenantUserId),
  ]);

  return (
    <DashboardLayout
      user={user}
      credential={credential}
      title="Campaign Manager"
      subtitle="Create and track broadcast WhatsApp marketing campaigns"
    >
      <CampaignsClient
        initialCampaigns={campaignsList}
        contacts={contactsList}
        credential={credential}
      />
    </DashboardLayout>
  );
}
