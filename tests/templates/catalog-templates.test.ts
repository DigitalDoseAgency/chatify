import { describe, it, expect, beforeEach, afterEach, spyOn } from "bun:test";
import { NextRequest } from "next/server";
import * as auth from "@/lib/auth";
import * as credQueries from "@/lib/db/queries/business-credentials";
import * as metaTemplates from "@/lib/meta/templates";

let submittedMetaPayloads: any[] = [];

describe("Ticket 08: Catalog Promotional Message Templates API Seam", () => {
  let userSpy: any;
  let effectiveUserSpy: any;
  let credSpy: any;
  let getTemplatesSpy: any;
  let createTemplateSpy: any;

  beforeEach(() => {
    submittedMetaPayloads = [];

    userSpy = spyOn(auth, "getCurrentUser").mockResolvedValue({
      id: "tenant-user-123",
      email: "business@example.com",
      role: "business",
    } as any);

    effectiveUserSpy = spyOn(auth, "getEffectiveUserId").mockReturnValue("tenant-user-123");

    credSpy = spyOn(credQueries, "getBusinessCredentialsByUserId").mockResolvedValue({
      id: "cred-1",
      userId: "tenant-user-123",
      wabaId: "waba_12345",
      accessToken: "meta_access_token_123",
    } as any);

    getTemplatesSpy = spyOn(metaTemplates, "getWabaTemplates").mockResolvedValue([
      {
        id: "tpl_1",
        name: "existing_template",
        status: "APPROVED",
        category: "MARKETING",
        language: "en_US",
        components: [],
      } as any,
    ]);

    createTemplateSpy = spyOn(metaTemplates, "createWabaTemplate").mockImplementation(
      async (wabaId: string, accessToken: string, payload: any) => {
        submittedMetaPayloads.push({ wabaId, accessToken, payload });

        // Validate CATALOG button constraints
        const buttonsComp = payload.components?.find((c: any) => c.type === "BUTTONS");
        if (buttonsComp && Array.isArray(buttonsComp.buttons)) {
          const catButtons = buttonsComp.buttons.filter((b: any) => b.type === "CATALOG");
          if (catButtons.length > 1) {
            throw new Error("Meta allows a maximum of 1 CATALOG button per template.");
          }
          if (catButtons.length === 1) {
            if (payload.category !== "MARKETING") {
              throw new Error("Templates containing a CATALOG button must have category 'MARKETING'.");
            }
            catButtons[0].text = "View catalog";
          }
        }

        return {
          id: "tpl_created_999",
          status: "PENDING",
          category: payload.category,
        } as any;
      }
    );
  });

  afterEach(() => {
    userSpy?.mockRestore?.();
    effectiveUserSpy?.mockRestore?.();
    credSpy?.mockRestore?.();
    getTemplatesSpy?.mockRestore?.();
    createTemplateSpy?.mockRestore?.();
  });

  it("POST /api/templates rejects CATALOG button when category is not MARKETING", async () => {
    const { POST } = await import("@/app/api/templates/route");

    const invalidPayload = {
      name: "invalid_catalog_template",
      category: "UTILITY",
      language: "en_US",
      components: [
        {
          type: "BODY",
          text: "Check out our catalog",
        },
        {
          type: "BUTTONS",
          buttons: [
            {
              type: "CATALOG",
              text: "View catalog",
            },
          ],
        },
      ],
    };

    const req = new NextRequest("http://localhost:3000/api/templates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(invalidPayload),
    });

    const res = await POST(req);
    const json = await res.json();

    expect(res.status).toBe(400);
    expect(json.success).toBe(false);
    expect(json.error).toContain("MARKETING");
  });

  it("POST /api/templates rejects multiple CATALOG buttons", async () => {
    const { POST } = await import("@/app/api/templates/route");

    const multiCatalogPayload = {
      name: "multi_catalog_template",
      category: "MARKETING",
      language: "en_US",
      components: [
        {
          type: "BODY",
          text: "Check out our catalogs",
        },
        {
          type: "BUTTONS",
          buttons: [
            { type: "CATALOG", text: "View catalog" },
            { type: "CATALOG", text: "View catalog" },
          ],
        },
      ],
    };

    const req = new NextRequest("http://localhost:3000/api/templates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(multiCatalogPayload),
    });

    const res = await POST(req);
    const json = await res.json();

    expect(res.status).toBe(400);
    expect(json.success).toBe(false);
    expect(json.error).toContain("maximum of 1 CATALOG button");
  });

  it("POST /api/templates creates valid MARKETING template with fixed 'View catalog' button", async () => {
    const { POST } = await import("@/app/api/templates/route");

    const validPayload = {
      name: "seasonal_catalog_showcase",
      category: "MARKETING",
      language: "en_US",
      components: [
        {
          type: "BODY",
          text: "Hello {{1}}! Explore our catalog now.",
        },
        {
          type: "BUTTONS",
          buttons: [
            {
              type: "CATALOG",
              text: "Custom Label Will Be Overridden",
            },
          ],
        },
      ],
    };

    const req = new NextRequest("http://localhost:3000/api/templates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(validPayload),
    });

    const res = await POST(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.id).toBe("tpl_created_999");
    expect(submittedMetaPayloads.length).toBe(1);

    const submitted = submittedMetaPayloads[0];
    expect(submitted.wabaId).toBe("waba_12345");
    const submittedButtons = submitted.payload.components.find((c: any) => c.type === "BUTTONS");
    expect(submittedButtons.buttons[0].type).toBe("CATALOG");
    expect(submittedButtons.buttons[0].text).toBe("View catalog");
  });
});
