import { requirePermission } from "@/lib/auth";
import { getBusinessCredentialsByUserId } from "@/lib/db/queries/business-credentials";
import { getWabaTemplates, type MetaTemplate } from "@/lib/meta/templates";
import DashboardLayout from "@/components/DashboardLayout";
import TemplatesClient from "@/components/templates/TemplatesClient";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function TemplatesPage() {
  const { user, tenantUserId } = await requirePermission("templates");
  const credential = await getBusinessCredentialsByUserId(tenantUserId);

  let initialTemplates: MetaTemplate[] = [];
  let fetchError: string | null = null;

  const isConnected = Boolean(
    credential && credential.wabaId && credential.accessToken
  );

  if (isConnected && credential?.wabaId && credential?.accessToken) {
    try {
      initialTemplates = await getWabaTemplates(
        credential.wabaId,
        credential.accessToken
      );
    } catch (err) {
      console.error("[TemplatesPage Load Error]:", err);
      fetchError =
        err instanceof Error
          ? err.message
          : "Failed to fetch WhatsApp templates from Meta Cloud API.";
    }
  }

  return (
    <DashboardLayout
      user={user}
      credential={credential}
      title="Message Templates"
      subtitle="Manage, test, and preview verified WhatsApp Cloud API templates"
    >
      {!isConnected || !credential ? (
        <div className="bg-white rounded-3xl border border-slate-200/80 p-8 sm:p-12 text-center shadow-xs space-y-4 max-w-xl mx-auto my-8">
          <div className="h-16 w-16 mx-auto rounded-3xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="w-8 h-8"
            >
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            </svg>
          </div>
          <div className="space-y-2">
            <h2 className="text-xl font-bold text-slate-900">
              Connect WhatsApp Business Account
            </h2>
            <p className="text-xs text-slate-500 leading-relaxed">
              To fetch and preview your Meta WhatsApp message templates, please link your WhatsApp Business Account (WABA) with Meta Embedded Signup.
            </p>
          </div>
          <div className="pt-2">
            <a
              href="/dashboard"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 shadow-md shadow-emerald-600/20 transition-all cursor-pointer"
            >
              <span>Go to Dashboard to Connect</span>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 20 20"
                fill="currentColor"
                className="w-4 h-4"
              >
                <path
                  fillRule="evenodd"
                  d="M3 10a.75.75 0 0 1 .75-.75h10.638L10.23 5.29a.75.75 0 1 1 1.04-1.08l5.5 5.25a.75.75 0 0 1 0 1.08l-5.5 5.25a.75.75 0 1 1-1.04-1.08l4.158-3.96H3.75A.75.75 0 0 1 3 10Z"
                  clipRule="evenodd"
                />
              </svg>
            </a>
          </div>
        </div>
      ) : (
        <TemplatesClient
          initialTemplates={initialTemplates}
          wabaId={credential.wabaId || undefined}
          wabaName={`WABA-${(credential.wabaId || "").slice(-6)}`}
          error={fetchError}
        />
      )}
    </DashboardLayout>
  );
}
