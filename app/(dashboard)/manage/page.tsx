import { requireBusiness } from "@/lib/auth";
import {
  getBusinessCredentialsByUserId,
  updateBusinessCredentials,
} from "@/lib/db/queries/business-credentials";
import { getAgentsByUserId } from "@/lib/db/queries/agents";
import { getUserById } from "@/lib/db/queries/users";
import { getUserPlanWithUsage } from "@/lib/db/queries/plans";
import {
  getBusinessSettingsByUserId,
  getDefaultBusinessSettings,
} from "@/lib/db/queries/business-settings";
import {
  getWhatsAppBusinessProfile,
  getWhatsAppPhoneDetails,
  parseMetaError,
} from "@/lib/meta/profile";
import DashboardLayout from "@/components/DashboardLayout";
import ManageClient from "@/components/manage/ManageClient";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function ManagePage() {
  const user = await requireBusiness();
  const [credential, initialAgents, fullUser, userPlan, dbBusinessSettings] = await Promise.all([
    getBusinessCredentialsByUserId(user.id).catch(() => null),
    getAgentsByUserId(user.id).catch(() => []),
    getUserById(user.id).catch(() => null),
    getUserPlanWithUsage(user.id).catch(() => null),
    getBusinessSettingsByUserId(user.id).catch(() => null),
  ]);

  const initialBusinessSettings = dbBusinessSettings || getDefaultBusinessSettings(user.id);

  const isConnected = Boolean(
    credential &&
      credential.wabaId &&
      credential.phoneNumberId &&
      credential.accessToken &&
      credential.status !== "disconnected"
  );

  let initialProfile = null;
  let initialAccount = null;
  let isTokenExpired = false;
  let initialError: string | null = null;
  let initialSyncedAt: string | null = null;

  if (isConnected && credential?.phoneNumberId && credential?.accessToken) {
    try {
      const [liveProfile, phoneDetails] = await Promise.all([
        getWhatsAppBusinessProfile(
          credential.phoneNumberId,
          credential.accessToken
        ),
        getWhatsAppPhoneDetails(
          credential.phoneNumberId,
          credential.accessToken,
          credential.wabaId || undefined
        ).catch(() => null),
      ]);

      if (
        phoneDetails?.messagingLimitTier &&
        phoneDetails.messagingLimitTier !== credential.messageLimitByMeta
      ) {
        await updateBusinessCredentials(credential.id, {
          messageLimitByMeta: phoneDetails.messagingLimitTier,
        }).catch(() => null);
        credential.messageLimitByMeta = phoneDetails.messagingLimitTier;
      }

      initialProfile = liveProfile;
      initialSyncedAt = new Date().toISOString();
      initialAccount = {
        wabaId: credential.wabaId || "",
        phoneNumberId: credential.phoneNumberId || "",
        displayPhoneNumber: phoneDetails?.displayPhoneNumber || fullUser?.phoneNumber || null,
        verifiedName: phoneDetails?.verifiedName || null,
        nameStatus: phoneDetails?.nameStatus || null,
        newDisplayName: phoneDetails?.newDisplayName || null,
        newNameStatus: phoneDetails?.newNameStatus || null,
        qualityRating: phoneDetails?.qualityRating || null,
        messagingLimitTier:
          phoneDetails?.messagingLimitTier ||
          credential.messageLimitByMeta ||
          "TIER_250",
        status: phoneDetails?.status || "CONNECTED",
        codeVerificationStatus: phoneDetails?.codeVerificationStatus || null,
      };
    } catch (err) {
      const parsed = parseMetaError(err);
      console.warn("[ManagePage Meta Direct Fetch Warning]:", parsed.technicalMessage);

      if (parsed.isTokenExpired) {
        isTokenExpired = true;
      }
      initialError = parsed.userMessage;

      initialAccount = {
        wabaId: credential.wabaId || "",
        phoneNumberId: credential.phoneNumberId || "",
        displayPhoneNumber: fullUser?.phoneNumber || null,
        messagingLimitTier: credential.messageLimitByMeta || "TIER_250",
        status: isTokenExpired ? "EXPIRED" : "CONNECTED",
      };
    }
  }

  return (
    <DashboardLayout
      user={user}
      credential={credential}
      title="Manage"
      subtitle="Business Settings & Operational Availability"
      noPadding={true}
      allowDisconnected={true}
    >
      <ManageClient
        user={user}
        credential={credential}
        initialAgents={initialAgents}
        initialProfile={initialProfile}
        initialAccount={initialAccount}
        isConnected={isConnected}
        isTokenExpired={isTokenExpired}
        initialSyncedAt={initialSyncedAt}
        initialError={initialError}
        fullUser={fullUser}
        userPlan={userPlan}
        initialBusinessSettings={initialBusinessSettings}
        initialLiveChatSettings={initialBusinessSettings}
      />
    </DashboardLayout>
  );
}
