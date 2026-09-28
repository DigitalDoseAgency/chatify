import { requirePermission } from "@/lib/auth";
import { getBusinessCredentialsByUserId } from "@/lib/db/queries/business-credentials";
import { getContactsByUserId } from "@/lib/db/queries/contacts";
import { getMediasByUserId } from "@/lib/db/queries/medias";
import { getFlowsByUserId } from "@/lib/db/queries/flows";
import { getWabaTemplates, type MetaTemplate } from "@/lib/meta/templates";
import DashboardLayout from "@/components/DashboardLayout";
import CampaignForm from "@/components/campaigns/CampaignForm";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function NewCampaignPage() {
  const { user, tenantUserId } = await requirePermission("campaigns");
  const [credential, contactsList, userMedias, flowsData] = await Promise.all([
    getBusinessCredentialsByUserId(tenantUserId),
    getContactsByUserId(tenantUserId),
    getMediasByUserId(tenantUserId),
    getFlowsByUserId(tenantUserId, { limit: 100 }),
  ]);

  let metaTemplates: MetaTemplate[] = [];
  if (credential?.wabaId && credential?.accessToken) {
    try {
      metaTemplates = await getWabaTemplates(
        credential.wabaId,
        credential.accessToken,
        100
      );
    } catch (e) {
      console.warn("Could not load Meta templates:", e);
    }
  }

  return (
    <DashboardLayout
      user={user}
      credential={credential}
      title="New Campaign"
      subtitle="Configure and launch a new WhatsApp marketing broadcast"
    >
      <CampaignForm
        contacts={contactsList}
        credential={credential}
        medias={userMedias}
        metaTemplates={metaTemplates}
        flows={flowsData.flows}
      />
    </DashboardLayout>
  );
}


