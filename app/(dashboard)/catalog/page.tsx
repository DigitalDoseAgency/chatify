import { requireBusiness } from "@/lib/auth";
import { getBusinessCredentialsByUserId } from "@/lib/db/queries/business-credentials";
import { getCatalogsByUserId, getActiveWabaCatalog } from "@/lib/db/queries/catalogs";
import DashboardLayout from "@/components/DashboardLayout";
import CatalogManagementView from "@/components/catalog/CatalogManagementView";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function CatalogPage() {
  const user = await requireBusiness();
  const credential = await getBusinessCredentialsByUserId(user.id);

  const [dbCatalogs, activeLinked] = await Promise.all([
    getCatalogsByUserId(user.id),
    getActiveWabaCatalog(user.id),
  ]);

  const initialCatalogs = dbCatalogs.map((c) => ({
    id: c.id,
    name: c.name,
    vertical: c.vertical || "commerce",
    productCount: c.productCount,
    isLinkedToWaba: c.isLinkedToWaba,
  }));

  return (
    <DashboardLayout
      user={user}
      credential={credential}
      title="WhatsApp Catalog"
      subtitle="Manage your Meta Commerce Catalog, phone commerce settings, and product inventory"
    >
      <div className="animate-in fade-in duration-200">
        <CatalogManagementView
          wabaId={credential?.wabaId}
          phoneNumberId={credential?.phoneNumberId}
          initialCatalogs={initialCatalogs}
          initialConnectedCatalogId={activeLinked?.id || (initialCatalogs.length > 0 ? initialCatalogs[0].id : null)}
          initialCartEnabled={credential?.isCartEnabled ?? false}
          initialCatalogVisible={credential?.isCatalogVisible ?? false}
        />
      </div>
    </DashboardLayout>
  );
}
