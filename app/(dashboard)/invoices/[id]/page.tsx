import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { requireBusiness } from "@/lib/auth";
import { getBusinessCredentialsByUserId } from "@/lib/db/queries/business-credentials";
import { getInvoiceWithDetails } from "@/lib/db/queries/subscriptions";
import DashboardLayout from "@/components/DashboardLayout";
import { InvoiceDocument } from "@/components/billing/InvoiceDocument";

export const dynamic = "force-dynamic";
export const revalidate = 0;

interface InvoicePageProps {
  params: Promise<{
    id: string;
  }>;
}

export default async function InvoiceDetailPage({ params }: InvoicePageProps) {
  const { id } = await params;
  const user = await requireBusiness({ allowExpiredTrial: true });

  const invoiceData = await getInvoiceWithDetails(id);
  if (!invoiceData || !invoiceData.invoice) {
    notFound();
  }

  // Authorize: Regular users can only see their own invoices, admins can see any
  const isOwner = invoiceData.invoice.userId === user.id;
  const isAdmin = user.role === "admin" || user.role === "superadmin";

  if (!isOwner && !isAdmin) {
    redirect("/plans");
  }

  const credential = await getBusinessCredentialsByUserId(user.id);

  return (
    <DashboardLayout
      user={user}
      credential={credential}
      title="Tax Invoice"
      subtitle={`Receipt & Tax Invoice ${invoiceData.invoice.providerInvoiceId}`}
      allowDisconnected={true}
    >
      <div className="space-y-6">
        {/* Navigation Breadcrumb (Screen only, hidden in print) */}
        <div className="no-print flex items-center justify-between">
          <Link
            href="/plans"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#008069] transition"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" />
            </svg>
            <span>Back to Plans &amp; Invoices</span>
          </Link>
        </div>

        {/* Invoice Printable View */}
        <Suspense
          fallback={
            <div className="flex items-center justify-center p-12">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-emerald-600 border-t-transparent" />
            </div>
          }
        >
          <InvoiceDocument
            invoice={invoiceData.invoice}
            customer={{
              name: invoiceData.user?.username || user.username,
              businessName: invoiceData.user?.username || user.username,
              email: invoiceData.user?.email || user.email,
              phone: invoiceData.user?.phoneNumber || undefined,
            }}
            plan={invoiceData.plan}
            subscription={invoiceData.subscription}
            showActions={true}
          />
        </Suspense>
      </div>
    </DashboardLayout>
  );
}
