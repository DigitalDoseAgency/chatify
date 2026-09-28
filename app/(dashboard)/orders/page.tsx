import { requireBusiness } from "@/lib/auth";
import { getBusinessCredentialsByUserId } from "@/lib/db/queries/business-credentials";
import DashboardLayout from "@/components/DashboardLayout";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function OrdersPage() {
  const user = await requireBusiness();
  const credential = await getBusinessCredentialsByUserId(user.id);

  return (
    <DashboardLayout
      user={user}
      credential={credential}
      title="WhatsApp Orders"
      subtitle="Track customer orders and purchase intents received via WhatsApp messages"
    >
      <div className="space-y-6 animate-in fade-in duration-200">
        <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-xs">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600 border border-blue-200">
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
                Incoming WhatsApp Orders
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Orders placed through WhatsApp interactive catalogs and flows will appear here.
              </p>
            </div>
          </div>
        </div>

        <div className="p-12 text-center rounded-2xl bg-white border border-slate-200 shadow-xs">
          <div className="mx-auto w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-3">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth="1.5"
              stroke="currentColor"
              className="w-6 h-6"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M15.75 10.5V6a3.75 3.75 0 1 0-7.5 0v4.5m11.356-1.993 1.263 12c.07.665-.45 1.243-1.119 1.243H4.25a1.125 1.125 0 0 1-1.12-1.243l1.264-12A1.125 1.125 0 0 1 5.513 7.5h12.974c.576 0 1.059.435 1.119 1.007ZM8.625 10.5a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm7.5 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Z"
              />
            </svg>
          </div>
          <h4 className="text-sm font-semibold text-slate-800">No Orders Yet</h4>
          <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1">
            When users interact with your catalog messages or complete checkout flows, new orders will be automatically logged.
          </p>
        </div>
      </div>
    </DashboardLayout>
  );
}
