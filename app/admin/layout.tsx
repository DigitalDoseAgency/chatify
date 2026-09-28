import { requireAdmin } from "@/lib/auth";
import { getAllUsersWithDetails } from "@/lib/db/queries/users";
import { AdminProvider } from "@/components/admin/AdminContext";
import AdminShell from "@/components/admin/AdminShell";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireAdmin();
  const users = await getAllUsersWithDetails();

  return (
    <AdminProvider initialUser={user} initialUsers={users}>
      <AdminShell>{children}</AdminShell>
    </AdminProvider>
  );
}
