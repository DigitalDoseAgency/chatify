import { requireAdmin } from "@/lib/auth";
import { getAllUsersWithDetails } from "@/lib/db/queries/users";
import { AdminProvider } from "@/components/admin/AdminContext";
import AdminShell from "@/components/admin/AdminShell";
import { headers } from "next/headers";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const reqHeaders = await headers();
  const nextUrl = reqHeaders.get("next-url") || reqHeaders.get("x-pathname") || "";
  const isChangePasswordPage = nextUrl.includes("change-password");

  const user = await requireAdmin({ allowPendingPasswordChange: isChangePasswordPage });

  // If password change is required, render children directly without AdminShell
  if (user.mustChangePassword) {
    return <>{children}</>;
  }

  const users = await getAllUsersWithDetails();

  return (
    <AdminProvider initialUser={user} initialUsers={users}>
      <AdminShell>{children}</AdminShell>
    </AdminProvider>
  );
}
