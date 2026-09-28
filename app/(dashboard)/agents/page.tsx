import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default function AgentsPage() {
  redirect("/manage?tab=agents");
}

