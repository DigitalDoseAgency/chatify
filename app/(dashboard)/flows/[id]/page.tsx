import { notFound, redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth";
import { getFlowWithGraph } from "@/lib/db/queries";
import FlowBuilder from "@/components/flows/builder/FlowBuilder";

export const dynamic = "force-dynamic";
export const revalidate = 0;

interface FlowEditorPageProps {
  params: Promise<{ id: string }>;
}

export default async function FlowEditorPage({ params }: FlowEditorPageProps) {
  const { user, tenantUserId } = await requirePermission("flows");
  const { id } = await params;

  if (!id) {
    redirect("/flows");
  }

  const flowGraph = await getFlowWithGraph(id, tenantUserId);

  if (!flowGraph) {
    notFound();
  }

  return <FlowBuilder initialData={flowGraph} />;
}
