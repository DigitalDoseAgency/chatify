import { describe, it, expect, beforeEach, afterEach, mock } from "bun:test";
import {
  getAccessibleCatalogs,
  createCatalog,
  updateCatalog,
  deleteCatalog,
  getConnectedWabaCatalog,
  switchWabaCatalog,
} from "@/lib/meta/catalog";

describe("Ticket 02 & 03: Catalog Administrative CRUD and Storefront Switching", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    globalThis.fetch = originalFetch;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  describe("getAccessibleCatalogs", () => {
    it("fetches owned and client catalogs from Meta and deduplicates them", async () => {
      globalThis.fetch = mock(async (url: any) => {
        const urlStr = String(url);
        if (urlStr.includes("/owned_product_catalogs")) {
          return new Response(
            JSON.stringify({
              data: [
                { id: "cat_101", name: "Summer Deals", product_count: 25, vertical: "commerce" },
                { id: "cat_102", name: "Winter Clothes", product_count: 50, vertical: "commerce" },
              ],
            }),
            { status: 200, headers: { "Content-Type": "application/json" } }
          );
        }
        if (urlStr.includes("/client_product_catalogs")) {
          return new Response(
            JSON.stringify({
              data: [
                // cat_101 shared as client as well, should be deduplicated
                { id: "cat_101", name: "Summer Deals", product_count: 25, vertical: "commerce" },
                { id: "cat_103", name: "Partner Electronics", product_count: 10, vertical: "commerce" },
              ],
            }),
            { status: 200, headers: { "Content-Type": "application/json" } }
          );
        }
        return new Response("Not found", { status: 404 });
      });

      const catalogs = await getAccessibleCatalogs("biz_999", "mock_token", true);
      expect(catalogs.length).toBe(3);
      expect(catalogs.map((c) => c.id)).toEqual(["cat_101", "cat_102", "cat_103"]);
    });
  });

  describe("Catalog CRUD Operations", () => {
    it("creates a new catalog under the business portfolio", async () => {
      let requestBody: any = null;
      globalThis.fetch = mock(async (url: any, opts: any) => {
        expect(String(url)).toContain("/biz_999/owned_product_catalogs");
        expect(opts?.method).toBe("POST");
        requestBody = JSON.parse(opts.body);
        return new Response(
          JSON.stringify({ id: "cat_new_555" }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      });

      const result = await createCatalog("biz_999", "New Festive Catalog", "mock_token");
      expect(result.id).toBe("cat_new_555");
      expect(requestBody.name).toBe("New Festive Catalog");
      expect(requestBody.vertical).toBe("commerce");
    });

    it("updates/renames an existing catalog", async () => {
      let requestBody: any = null;
      globalThis.fetch = mock(async (url: any, opts: any) => {
        expect(String(url)).toContain("/cat_101");
        expect(opts?.method).toBe("POST");
        requestBody = JSON.parse(opts.body);
        return new Response(
          JSON.stringify({ success: true }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      });

      const result = await updateCatalog("cat_101", "Renamed Summer Catalog", "mock_token");
      expect(result.success).toBe(true);
      expect(requestBody.name).toBe("Renamed Summer Catalog");
    });

    it("deletes a catalog via HTTP DELETE", async () => {
      globalThis.fetch = mock(async (url: any, opts: any) => {
        expect(String(url)).toContain("/cat_101");
        expect(opts?.method).toBe("DELETE");
        return new Response(
          JSON.stringify({ success: true }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      });

      const result = await deleteCatalog("cat_101", "mock_token");
      expect(result.success).toBe(true);
    });
  });

  describe("switchWabaCatalog (Ticket 03)", () => {
    it("executes atomic unlink, link, and syncs commerce settings across verified phone numbers", async () => {
      const calls: Array<{ url: string; method: string }> = [];

      globalThis.fetch = mock(async (url: any, opts: any) => {
        const urlStr = String(url);
        const method = opts?.method || "GET";
        calls.push({ url: urlStr, method });

        // Unlink old catalog
        if (method === "DELETE" && urlStr.includes("/waba_123/product_catalogs")) {
          expect(urlStr).toContain("catalog_id=cat_old");
          return new Response(JSON.stringify({ success: true }), { status: 200 });
        }

        // Link new catalog
        if (method === "POST" && urlStr.includes("/waba_123/product_catalogs")) {
          expect(opts?.body).toContain("catalog_id=cat_new");
          return new Response(JSON.stringify({ success: true }), { status: 200 });
        }

        // Sync commerce settings
        if (method === "POST" && urlStr.includes("/whatsapp_commerce_settings")) {
          expect(urlStr).toContain("is_catalog_visible=true");
          expect(urlStr).toContain("is_cart_enabled=true");
          return new Response(JSON.stringify({ success: true }), { status: 200 });
        }

        return new Response(JSON.stringify({ success: true }), { status: 200 });
      });

      const result = await switchWabaCatalog({
        wabaId: "waba_123",
        currentCatalogId: "cat_old",
        newCatalogId: "cat_new",
        accessToken: "mock_token",
        verifiedPhoneNumbers: ["phone_1", "phone_2"],
      });

      expect(result.success).toBe(true);
      expect(result.catalogId).toBe("cat_new");

      // Verify sequence: DELETE old -> POST new -> update phone 1 -> update phone 2
      expect(calls[0].method).toBe("DELETE");
      expect(calls[0].url).toContain("/waba_123/product_catalogs");

      expect(calls[1].method).toBe("POST");
      expect(calls[1].url).toContain("/waba_123/product_catalogs");

      const phoneCalls = calls.filter((c) => c.url.includes("/whatsapp_commerce_settings"));
      expect(phoneCalls.length).toBe(2);
      expect(phoneCalls[0].url).toContain("phone_1");
      expect(phoneCalls[1].url).toContain("phone_2");
    });

    it("throws helpful error when Meta returns subcode 2388027 (single catalog restriction)", async () => {
      globalThis.fetch = mock(async (url: any, opts: any) => {
        if (opts?.method === "POST") {
          return new Response(
            JSON.stringify({
              error: {
                message: "WABA should have maximum one product catalog",
                type: "OAuthException",
                code: 100,
                error_subcode: 2388027,
              },
            }),
            { status: 400, headers: { "Content-Type": "application/json" } }
          );
        }
        return new Response(JSON.stringify({ success: true }), { status: 200 });
      });

      await expect(
        switchWabaCatalog({
          wabaId: "waba_123",
          currentCatalogId: null,
          newCatalogId: "cat_new",
          accessToken: "mock_token",
        })
      ).rejects.toThrow(/only support one active catalog/i);
    });
  });
});
