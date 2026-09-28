import React from "react";
import { getCurrentUser, type SessionUser } from "@/lib/auth";
import { getBusinessCredentialsByUserId } from "@/lib/db/queries/business-credentials";
import DashboardLayout from "@/components/DashboardLayout";
import SmsPrototypeClient from "@/components/sms-prototype/SmsPrototypeClient";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function SmsPrototypePage() {
  let user = await getCurrentUser();
  let credential = null;

  if (user) {
    try {
      credential = await getBusinessCredentialsByUserId(user.id);
    } catch {
      credential = null;
    }
  } else {
    // Fallback mock session so prototype can be evaluated immediately without database login roadblock
    user = {
      id: "proto-business-user",
      username: "Digital Dose Admin",
      email: "admin@digitaldose.app",
      role: "business",
    };
  }

  return (
    <DashboardLayout
      user={user}
      credential={credential}
      title="SMS Gateway & Integration"
      subtitle="Prototype Studio: Comparing 5 radically different user-side UI architectures for SMS Integration"
    >
      <SmsPrototypeClient />
    </DashboardLayout>
  );
}
