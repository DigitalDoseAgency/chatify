import React from "react";
import { requireSuperAdmin } from "@/lib/auth";
import { getAdministrators } from "@/lib/db/queries/users";
import { AdministratorsView } from "@/components/admin/AdministratorsView";

export const metadata = {
  title: "Administrator Management | WhatsApp Portal Admin",
  description: "Manage platform administrators, permissions, and security controls.",
};

export default async function AdministratorsPage() {
  const currentAdmin = await requireSuperAdmin();
  const administrators = await getAdministrators();

  return (
    <div className="max-w-7xl mx-auto py-4">
      <AdministratorsView
        initialAdmins={administrators}
        currentUserId={currentAdmin.id}
      />
    </div>
  );
}
