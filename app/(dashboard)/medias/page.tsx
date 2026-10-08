import { requirePermission } from "@/lib/auth";
import { getBusinessCredentialsByUserId } from "@/lib/db/queries/business-credentials";
import { getMediasByUserId } from "@/lib/db/queries/medias";
import DashboardLayout from "@/components/DashboardLayout";
import MediasClient from "@/components/medias/MediasClient";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function MediasPage() {
  const { user, tenantUserId } = await requirePermission("medias");
  const [credential, mediasList] = await Promise.all([
    getBusinessCredentialsByUserId(tenantUserId),
    getMediasByUserId(tenantUserId),
  ]);

  return (
    <DashboardLayout
      user={user}
      credential={credential}
      title="Media Library"
      subtitle="Upload, compress, and manage images & videos for WhatsApp campaigns"
    >
      <MediasClient initialMedias={mediasList} />
    </DashboardLayout>
  );
}
