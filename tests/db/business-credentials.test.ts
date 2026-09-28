import { describe, it, expect } from "bun:test";
import { businessCredentials, type BusinessCredential } from "@/lib/db/schema/business-credentials";

describe("Ticket 03: Business Credentials Schema Alignment", () => {
  it("declares id column with serial integer data type", () => {
    // Verify Drizzle column declaration type for id
    expect(businessCredentials.id.dataType).toMatch(/number/);
    expect(businessCredentials.id.columnType).toBe("PgSerial");
  });

  it("infers BusinessCredential type with id as number", () => {
    const mockRecord: BusinessCredential = {
      id: 52,
      userId: "2e7c0c35-54f9-415c-ab6e-9a796a492f22",
      wabaId: "4482102432109357",
      phoneNumberId: "1292469563946226",
      accessToken: "test-token",
      isCartEnabled: false,
      isCatalogVisible: false,
      messageLimitByMeta: "TIER_250",
      adAccountId: null,
      facebookPageId: null,
      metaDatasetId: null,
      metaAdsAccessToken: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    expect(typeof mockRecord.id).toBe("number");
    expect(mockRecord.id).toBe(52);
  });
});
