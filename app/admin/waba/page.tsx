import { redirect } from "next/navigation";

export default function AdminWabaRedirect() {
  redirect("/admin/connections");
}
