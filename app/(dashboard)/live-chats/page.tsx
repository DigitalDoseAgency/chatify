import { requirePermission } from "@/lib/auth";
import { getBusinessCredentialsByUserId } from "@/lib/db/queries/business-credentials";
import DashboardLayout from "@/components/DashboardLayout";
import { InboxPage } from "@/components/inbox/InboxPage";

export const dynamic = "force-dynamic";
export const revalidate = 0;

interface LiveChatsPageProps {
  searchParams?: Promise<{ phone?: string; contactId?: string }>;
}

export default async function LiveChatsPage({ searchParams }: LiveChatsPageProps) {
  const { user, tenantUserId } = await requirePermission("live_chats");
  const rawCredential = await getBusinessCredentialsByUserId(tenantUserId);
  const resolvedParams = searchParams ? await searchParams : {};
  const initialPhone = resolvedParams.phone || null;

  // Ensure props are safely serialized plain objects across Server-to-Client component boundary
  const credential = rawCredential
    ? JSON.parse(JSON.stringify(rawCredential))
    : null;
  const sessionUser = user ? JSON.parse(JSON.stringify(user)) : null;

  const isConnected = Boolean(
    credential &&
      credential.wabaId &&
      credential.phoneNumberId &&
      credential.accessToken
  );

  return (
    <DashboardLayout
      user={sessionUser}
      credential={credential}
      title="Live Chats"
      subtitle="Live two-way WhatsApp messaging and customer inbox"
      noPadding={true}
    >
      {!isConnected || !credential ? (
        <div className="bg-white rounded-3xl border border-slate-200/80 p-8 sm:p-12 text-center shadow-xs space-y-4 max-w-xl mx-auto my-12">
          <div className="h-16 w-16 mx-auto rounded-3xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="w-8 h-8"
            >
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
          </div>
          <div className="space-y-2">
            <h2 className="text-xl font-bold text-slate-900">
              WhatsApp Account Not Connected
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Connect your official Meta WhatsApp Business Cloud API account to view live customer chats, receive incoming messages, and reply in real time.
            </p>
          </div>
        </div>
      ) : (
        <InboxPage
          user={{
            ...user,
            id: tenantUserId || user.id,
          }}
          credential={credential}
          initialPhone={initialPhone}
        />
      )}
    </DashboardLayout>
  );
}
