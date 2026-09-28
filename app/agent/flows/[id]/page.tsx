import { notFound, redirect } from "next/navigation";
import { requireAgent } from "@/lib/auth";
import { getFlowWithGraph } from "@/lib/db/queries";
import FlowBuilder from "@/components/flows/builder/FlowBuilder";

export const dynamic = "force-dynamic";
export const revalidate = 0;

interface AgentFlowEditorPageProps {
  params: Promise<{ id: string }>;
}

export default async function AgentFlowEditorPage({
  params,
}: AgentFlowEditorPageProps) {
  const { agent, tenant } = await requireAgent();

  const permissions = Array.isArray(agent.permissions)
    ? (agent.permissions as string[])
    : [];

  if (!permissions.includes("flows")) {
    redirect("/agent/flows");
  }

  const { id } = await params;
  if (!id) {
    redirect("/agent/flows");
  }

  const tenantUserId = tenant?.id || agent.userId;
  const flowGraph = await getFlowWithGraph(id, tenantUserId);

  if (!flowGraph) {
    notFound();
  }

  return (
    <FlowBuilder
      initialData={flowGraph}
      backUrl="/agent/flows"
    />
  );
}
