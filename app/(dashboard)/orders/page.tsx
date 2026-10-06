import { requireBusiness } from "@/lib/auth";
import { getBusinessCredentialsByUserId } from "@/lib/db/queries/business-credentials";
import DashboardLayout from "@/components/DashboardLayout";
import { OrdersManagementView } from "@/components/orders/OrdersManagementView";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function OrdersPage() {
  const user = await requireBusiness();
  const credential = await getBusinessCredentialsByUserId(user.id);

  return (
    <DashboardLayout
      user={user}
      credential={credential}
      title="WhatsApp Orders"
      subtitle="Track, fulfill, and manage customer orders received via WhatsApp catalogs and shopping carts"
    >
      <div className="animate-in fade-in duration-200">
        <OrdersManagementView />
      </div>
    </DashboardLayout>
  );
}

