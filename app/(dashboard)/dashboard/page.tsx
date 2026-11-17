import { redirect } from "next/navigation";
import { requireBusiness } from "@/lib/auth";
import {
  getBusinessCredentialsByUserId,
  updateBusinessCredentials,
} from "@/lib/db/queries/business-credentials";
import { getUserDashboardData } from "@/lib/db/queries/dashboard";
import { getUserPlanWithUsage } from "@/lib/db/queries/plans";
import {
  getWhatsAppPhoneDetails,
  parseMetaError,
  type WhatsAppPhoneDetailsData,
} from "@/lib/meta/profile";
import { getWabaMessagingLimit } from "@/lib/meta/client";
import DashboardLayout from "@/components/DashboardLayout";
import DashboardClient from "@/components/dashboard/DashboardClient";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function DashboardPage() {
  const user = await requireBusiness();
  if (user.role === "admin") {
    redirect("/admin");
  }

  // Fetch business credentials, aggregated dashboard metrics, and user plan in parallel
  const [credential, dashboardData, userPlan] = await Promise.all([
    getBusinessCredentialsByUserId(user.id),
    getUserDashboardData(user.id),
    getUserPlanWithUsage(user.id).catch(() => null),
  ]);

  const hasActivePlan = Boolean(userPlan?.activePlan);

  const isConnected = Boolean(
    credential &&
      credential.wabaId &&
      credential.phoneNumberId &&
      credential.accessToken &&
      credential.status !== "disconnected"
  );

  let phoneDetails: WhatsAppPhoneDetailsData | null = null;
  let isTokenExpired = false;

  // Safe live Meta Cloud API fetch for phone status and verified badges
  if (isConnected && credential?.phoneNumberId && credential?.accessToken) {
    try {
      phoneDetails = await getWhatsAppPhoneDetails(
        credential.phoneNumberId,
        credential.accessToken,
        credential.wabaId || undefined
      );

      // If phone node didn't yield a limit, query WABA portfolio limit directly
      if (
        !phoneDetails?.messagingLimitTier &&
        credential.wabaId &&
        credential.accessToken
      ) {
        const wabaLimit = await getWabaMessagingLimit(
          credential.wabaId,
          credential.accessToken
        );
        if (wabaLimit) {
          if (!phoneDetails) {
            phoneDetails = { id: credential.phoneNumberId, messagingLimitTier: wabaLimit };
          } else {
            phoneDetails.messagingLimitTier = wabaLimit;
          }
        }
      }

      // If Meta returned a messaging limit tier, ensure database stays synced
      if (
        phoneDetails?.messagingLimitTier &&
        phoneDetails.messagingLimitTier !== credential.messageLimitByMeta
      ) {
        await updateBusinessCredentials(credential.id, {
          messageLimitByMeta: phoneDetails.messagingLimitTier,
        });
        credential.messageLimitByMeta = phoneDetails.messagingLimitTier;
      }
    } catch (err) {
      const parsed = parseMetaError(err);
      console.warn(
        "[DashboardPage Meta Phone Details Fetch Warning]:",
        parsed.technicalMessage
      );
      if (parsed.isTokenExpired) {
        isTokenExpired = true;
      }
    }
  }

  return (
    <DashboardLayout
      user={user}
      credential={credential}
      title="Dashboard"
      subtitle="Overview of campaigns, delivery analytics, and WhatsApp Business status"
      allowDisconnected={true}
      hasActivePlan={hasActivePlan}
    >
      <DashboardClient
        user={user}
        credential={credential}
        phoneDetails={phoneDetails}
        isTokenExpired={isTokenExpired}
        dashboardData={dashboardData}
        hasActivePlan={hasActivePlan}
      />
    </DashboardLayout>
  );
}
