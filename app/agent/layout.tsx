import React from "react";
import { requireAgent } from "@/lib/auth";
import AgentLayoutClient from "@/components/agent/AgentLayoutClient";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function AgentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, agent, tenant } = await requireAgent();

  return (
    <AgentLayoutClient user={user} agent={agent} tenant={tenant}>
      {children}
    </AgentLayoutClient>
  );
}
