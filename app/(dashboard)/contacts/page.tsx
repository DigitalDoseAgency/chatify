import { requirePermission } from "@/lib/auth";
import { getBusinessCredentialsByUserId } from "@/lib/db/queries/business-credentials";
import { getContactsPaginated } from "@/lib/db/queries/contacts";
import DashboardLayout from "@/components/DashboardLayout";
import ContactsClient from "@/components/contacts/ContactsClient";

export const dynamic = "force-dynamic";
export const revalidate = 0;

interface PageProps {
  searchParams: Promise<{
    page?: string;
    pageSize?: string;
    search?: string;
    category?: string;
  }>;
}

export default async function ContactsPage({ searchParams }: PageProps) {
  const { user, tenantUserId } = await requirePermission("contacts");
  const query = await searchParams;

  const page = query.page ? parseInt(query.page, 10) : 1;
  const pageSize = query.pageSize ? parseInt(query.pageSize, 10) : 20;

  const [credential, paginatedData] = await Promise.all([
    getBusinessCredentialsByUserId(tenantUserId),
    getContactsPaginated(tenantUserId, {
      page,
      pageSize,
      search: query.search,
      category: query.category,
    }),
  ]);

  return (
    <DashboardLayout
      user={user}
      credential={credential}
      title="Contacts"
      subtitle="Audience directory, customer segmentation, and direct WhatsApp messaging"
    >
      <ContactsClient
        initialContacts={paginatedData.contacts}
        initialPagination={paginatedData.pagination}
        userId={tenantUserId}
      />
    </DashboardLayout>
  );
}
