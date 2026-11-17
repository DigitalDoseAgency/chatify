import { requireAuth, getEffectiveUserId } from "@/lib/auth";
import { getBusinessCredentialsByUserId } from "@/lib/db/queries/business-credentials";
import {
  checkCatalogPermission,
  getBusinessPortfolioId,
  getAccessibleCatalogs,
  getConnectedWabaCatalog,
  getWhatsAppCommerceSettings,
  type MetaCatalog,
} from "@/lib/meta/catalog";
import DashboardLayout from "@/components/DashboardLayout";
import CatalogClient from "@/components/catalog/CatalogClient";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function CatalogPage() {
  const user = await requireAuth();
  const tenantUserId = getEffectiveUserId(user);
  const credential = await getBusinessCredentialsByUserId(tenantUserId);

  const isConnected = Boolean(
    credential &&
      credential.wabaId &&
      credential.accessToken &&
      credential.status !== "disconnected"
  );

  let initialCatalogs: MetaCatalog[] = [];
  let initialActiveCatalogId: string | null = credential?.selectedCatalogId || null;
  let hasCatalogPermission = false;
  let businessId: string | null = null;
  let fetchError: string | null = null;

  let commerceSettings = {
    is_cart_enabled: credential?.isCartEnabled ?? true,
    is_catalog_visible: credential?.isCatalogVisible ?? true,
  };

  if (isConnected && credential?.wabaId && credential?.accessToken) {
    try {
      // 1. Check token permissions
      const permissionResult = await checkCatalogPermission(credential.accessToken);
      hasCatalogPermission = permissionResult.hasPermission;

      // 2. Resolve Business Portfolio ID
      businessId = await getBusinessPortfolioId(
        credential.wabaId,
        credential.accessToken
      );

      // 3. Resolve active catalog on WABA
      const activeWabaCatalog = await getConnectedWabaCatalog(
        credential.wabaId,
        credential.accessToken
      );
      if (activeWabaCatalog) {
        initialActiveCatalogId = activeWabaCatalog.id;
      }

      // 4. Fetch all accessible catalogs
      if (businessId) {
        initialCatalogs = await getAccessibleCatalogs(
          businessId,
          credential.accessToken
        );
      }

      // Ensure active catalog is in the list
      if (
        activeWabaCatalog &&
        !initialCatalogs.some((c) => c.id === activeWabaCatalog.id)
      ) {
        initialCatalogs.unshift({
          ...activeWabaCatalog,
          is_active: true,
        });
      }

      // 5. Commerce settings
      if (credential.phoneNumberId) {
        try {
          commerceSettings = await getWhatsAppCommerceSettings(
            credential.phoneNumberId,
            credential.accessToken
          );
        } catch {
          // Fall back to database defaults
        }
      }
    } catch (err: any) {
      console.error("[CatalogPage Server Load Error]:", err);
      fetchError = err.message || "Failed to load catalog data";
    }
  }

  return (
    <DashboardLayout
      user={user}
      credential={credential}
      title="WhatsApp Catalogs"
      subtitle="Manage product catalogs, rotate active storefronts, and inspect commerce visibility"
    >
      {!isConnected || !credential ? (
        <div className="bg-white rounded-xl border border-slate-200/80 p-8 sm:p-12 text-center shadow-xs space-y-4 max-w-xl mx-auto my-8">
          <div className="h-14 w-14 mx-auto rounded-xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="w-7 h-7"
            >
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            </svg>
          </div>
          <div className="space-y-2">
            <h2 className="text-xl font-bold text-slate-800">
              Connect WhatsApp Business Account
            </h2>
            <p className="text-sm text-slate-500">
              To manage WhatsApp catalogs and sync products, please connect your
              WhatsApp Business Account first.
            </p>
          </div>
          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            <a
              href="/api/whatsapp/connect"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#008069] text-white font-semibold text-sm hover:bg-[#006e5a] transition-colors shadow-2xs"
            >
              <svg className="w-4 h-4 fill-current shrink-0" viewBox="0 0 24 24">
                <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
              </svg>
              <span>Connect via Facebook OAuth</span>
            </a>
            <a
              href="/dashboard"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-slate-200 bg-white text-slate-700 font-semibold text-sm hover:bg-slate-50 transition-colors shadow-2xs"
            >
              Dashboard Settings
            </a>
          </div>
        </div>
      ) : (
        <CatalogClient
          initialCatalogs={initialCatalogs}
          initialActiveCatalogId={initialActiveCatalogId}
          initialCommerceSettings={commerceSettings}
          hasCatalogPermission={hasCatalogPermission}
          businessId={businessId}
          wabaId={credential.wabaId || undefined}
          error={fetchError}
        />
      )}
    </DashboardLayout>
  );
}
