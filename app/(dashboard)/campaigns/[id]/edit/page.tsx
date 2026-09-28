import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/auth";
import { getBusinessCredentialsByUserId } from "@/lib/db/queries/business-credentials";
import { getCampaignByIdAndUser } from "@/lib/db/queries/campaigns";
import { getContactsByUserId } from "@/lib/db/queries/contacts";
import { getMediasByUserId } from "@/lib/db/queries/medias";
import { getFlowsByUserId } from "@/lib/db/queries/flows";
import { getWabaTemplates, type MetaTemplate } from "@/lib/meta/templates";
import DashboardLayout from "@/components/DashboardLayout";
import CampaignForm from "@/components/campaigns/CampaignForm";

export const dynamic = "force-dynamic";
export const revalidate = 0;

interface EditCampaignPageProps {
  params: Promise<{ id: string }>;
}

export default async function EditCampaignPage({ params }: EditCampaignPageProps) {
  const { user, tenantUserId } = await requirePermission("campaigns");
  const { id } = await params;

  const [credential, campaign, contactsList, userMedias, flowsData] = await Promise.all([
    getBusinessCredentialsByUserId(tenantUserId),
    getCampaignByIdAndUser(id, tenantUserId),
    getContactsByUserId(tenantUserId),
    getMediasByUserId(tenantUserId),
    getFlowsByUserId(tenantUserId, { limit: 100 }),
  ]);

  if (!campaign) {
    notFound();
  }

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
      title="Edit Campaign"
      subtitle={`Configure settings and message template for ${campaign.name}`}
    >
      <CampaignForm
        campaign={campaign}
        contacts={contactsList}
        credential={credential}
        medias={userMedias}
        metaTemplates={metaTemplates}
        flows={flowsData.flows}
      />
    </DashboardLayout>
  );
}


