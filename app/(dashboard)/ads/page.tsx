import { requireBusiness } from "@/lib/auth";
import { getBusinessCredentialsByUserId } from "@/lib/db/queries/business-credentials";
import { getMetaAdsByUserId } from "@/lib/db/queries/meta-ads";
import { AdsDashboardClient } from "@/components/ads/AdsDashboardClient";
import DashboardLayout from "@/components/DashboardLayout";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function AdsPage() {
  const user = await requireBusiness();
  const credential = await getBusinessCredentialsByUserId(user.id);
  const ads = await getMetaAdsByUserId(user.id);

  return (
    <DashboardLayout
      user={user}
      credential={credential}
      title="Meta WhatsApp Ads"
      subtitle="Create and manage Click to WhatsApp ad campaigns with automated 72-hour zero-fee messaging"
      allowDisconnected={true}
    >
      <AdsDashboardClient
        initialAds={ads}
        adAccountId={credential?.adAccountId}
        facebookPageId={credential?.facebookPageId}
        hasAdsToken={Boolean(credential?.metaAdsAccessToken)}
        isWhatsAppConnected={Boolean(credential?.phoneNumberId && credential?.wabaId)}
        businessName={user.username || "Your Business"}
        businessPhone={credential?.phoneNumberId ? `+${credential.phoneNumberId}` : undefined}
      />
    </DashboardLayout>
  );
}
