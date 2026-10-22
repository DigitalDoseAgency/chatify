import { requireAuth } from "@/lib/auth";
import { getBusinessCredentialsByUserId } from "@/lib/db/queries/business-credentials";
import {
  getUserTicketsWithCount,
  getTicketMetrics,
} from "@/lib/db/queries/tickets";
import DashboardLayout from "@/components/DashboardLayout";
import UserTicketsClient from "./_components/UserTicketsClient";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function SupportTicketsPage() {
  const user = await requireAuth();

  // If user is an agent, resolve their tenant user ID, otherwise use user.id
  const effectiveUserId =
    user.role === "agent" && user.tenantUserId ? user.tenantUserId : user.id;

  const [credential, initialTickets, initialMetrics] = await Promise.all([
    getBusinessCredentialsByUserId(effectiveUserId),
    getUserTicketsWithCount(user.id),
    getTicketMetrics(user.id),
  ]);

  return (
    <DashboardLayout
      user={user}
      credential={credential}
      title="Support Tickets"
      subtitle="Generate and track support tickets for technical issues, billing, WhatsApp API, or campaigns"
      allowDisconnected={true}
    >
      <UserTicketsClient
        initialTickets={initialTickets}
        initialMetrics={initialMetrics}
      />
    </DashboardLayout>
  );
}
