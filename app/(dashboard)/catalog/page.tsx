import { requireBusiness } from "@/lib/auth";
import { getBusinessCredentialsByUserId } from "@/lib/db/queries/business-credentials";
import DashboardLayout from "@/components/DashboardLayout";
import Link from "next/link";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function CatalogPage() {
  const user = await requireBusiness();
  const credential = await getBusinessCredentialsByUserId(user.id);

  return (
    <DashboardLayout
      user={user}
      credential={credential}
      title="WhatsApp Catalog"
      subtitle="Manage your Meta Commerce Catalog and sync products directly into WhatsApp chats"
    >
      <div className="space-y-6 animate-in fade-in duration-200">
        {/* Top Status & Sync Banner */}
        <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-200">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="w-6 h-6"
                >
                  <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
                  <path d="M3 6h18" />
                  <path d="M16 10a4 4 0 0 1-8 0" />
                </svg>
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  WhatsApp Commerce Catalog
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Connect your Meta Commerce Manager catalog to share single and multi-product messages with customers.
                </p>
              </div>
            </div>

            <a
              href="https://business.facebook.com/commerce"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 transition shadow-xs"
            >
              <span>Meta Commerce Manager</span>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 20 20"
                fill="currentColor"
                className="w-3.5 h-3.5"
              >
                <path
                  fillRule="evenodd"
                  d="M4.25 5.5a.75.75 0 00-.75.75v8.5c0 .414.336.75.75.75h8.5a.75.75 0 00.75-.75v-4a.75.75 0 011.5 0v4A2.25 2.25 0 0112.75 17h-8.5A2.25 2.25 0 012 14.75v-8.5A2.25 2.25 0 014.25 4h4a.75.75 0 010 1.5h-4z"
                  clipRule="evenodd"
                />
                <path
                  fillRule="evenodd"
                  d="M6.194 12.753a.75.75 0 001.06 1.06l7.246-7.246v3.183a.75.75 0 001.5 0V5.25a.75.75 0 00-.75-.75h-4.5a.75.75 0 000 1.5h3.183l-7.239 7.253z"
                  clipRule="evenodd"
                />
              </svg>
            </a>
          </div>
        </div>

        {/* Catalog Details & Quick Setup Card */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-xs">
            <h4 className="text-sm font-bold text-slate-900 mb-2">
              WhatsApp Business Account Linkage
            </h4>
            <p className="text-xs text-slate-500 leading-relaxed mb-4">
              To send product messages, your catalog must be linked to your WhatsApp Business Account (WABA ID:{" "}
              <span className="font-mono font-semibold text-slate-700">
                {credential?.wabaId || "Not Connected"}
              </span>
              ) in Meta Business Manager.
            </p>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2 text-xs">
              <div className="flex items-center justify-between text-slate-600">
                <span>WABA Status</span>
                <span className="font-semibold text-emerald-600">
                  {credential?.wabaId ? "Linked" : "Unlinked"}
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span>Catalog Messages</span>
                <span className="font-semibold text-slate-900">Supported via Flows & Interactive</span>
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-xs">
            <h4 className="text-sm font-bold text-slate-900 mb-2">
              Interactive Commerce Messages
            </h4>
            <p className="text-xs text-slate-500 leading-relaxed mb-4">
              Send interactive Single-Product Messages (SPM) or Multi-Product Messages (MPM) directly to users from Live Chat or automated Campaign flows.
            </p>
            <div className="flex gap-3">
              <Link
                href="/templates"
                className="px-3.5 py-2 text-xs font-medium rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition"
              >
                Template Manager
              </Link>
              <Link
                href="/flows"
                className="px-3.5 py-2 text-xs font-medium rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition"
              >
                Flows Builder
              </Link>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
