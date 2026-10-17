import Link from "next/link";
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
        <div className="bg-white rounded-2xl border border-slate-200 p-8 sm:p-12 text-center shadow-xs space-y-5 max-w-lg mx-auto my-16">
          <div className="h-14 w-14 mx-auto rounded-2xl bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              className="w-7 h-7 text-emerald-600"
            >
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
          </div>
          <div className="space-y-1.5">
            <h2 className="text-lg font-semibold text-slate-900 tracking-tight">
              WhatsApp Account Not Connected
            </h2>
            <p className="text-xs text-slate-500 leading-relaxed max-w-sm mx-auto">
              Connect your official Meta WhatsApp Business Cloud account to view live customer chats, receive incoming messages, and reply in real time.
            </p>
          </div>
          <div>
            <Link
              href="/manage"
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition-colors"
            >
              Configure WhatsApp Account
            </Link>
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
