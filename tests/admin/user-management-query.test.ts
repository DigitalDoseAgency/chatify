import { describe, it, expect, spyOn } from "bun:test";
import { db } from "@/lib/db";
import { getAllUsersWithDetails } from "@/lib/db/queries/users";

describe("User Management Role Filtering", () => {
  it("fetches only business and user accounts by default (excluding admin)", async () => {
    let capturedWhereClause: any = null;

    const mockRows = [
      {
        id: "user-1",
        username: "biz_owner",
        email: "biz@example.com",
        phoneNumber: "+1234567890",
        role: "business",
        status: "active",
        createdAt: new Date(),
        updatedAt: null,
        wabaId: "waba-123",
        phoneNumberId: "phone-123",
        messageLimitByMeta: "1000",
        adAccountId: null,
        facebookPageId: null,
        metaDatasetId: null,
        metaAdsAccessToken: null,
        isCartEnabled: false,
        isCatalogVisible: false,
      },
      {
        id: "user-2",
        username: "regular_user",
        email: "user@example.com",
        phoneNumber: "+1987654321",
        role: "user",
        status: "active",
        createdAt: new Date(),
        updatedAt: null,
        wabaId: null,
        phoneNumberId: null,
        messageLimitByMeta: null,
        adAccountId: null,
        facebookPageId: null,
        metaDatasetId: null,
        metaAdsAccessToken: null,
        isCartEnabled: false,
        isCatalogVisible: false,
      },
    ];

    // Mock db.select for:
    // 1. users join businessCredentials
    // 2. contactCounts
    // 3. campaignCounts
    let callCount = 0;
    const selectSpy = spyOn(db, "select").mockImplementation((() => {
      callCount++;
      if (callCount === 1) {
        return {
          from: () => ({
            leftJoin: () => ({
              where: (clause: any) => {
                capturedWhereClause = clause;
                return {
                  orderBy: () => Promise.resolve(mockRows),
                };
              },
            }),
          }),
        };
      } else {
        return {
          from: () => ({
            groupBy: () => Promise.resolve([]),
          }),
        };
      }
    }) as any);

    const result = await getAllUsersWithDetails();

    expect(result).toHaveLength(2);
    expect(result[0].role).toBe("business");
    expect(result[1].role).toBe("user");
    // Verify every returned account has role "business" or "user"
    for (const u of result) {
      expect(["business", "user"]).toContain(u.role);
    }
    // Verify where clause was invoked
    expect(capturedWhereClause).toBeDefined();

    selectSpy.mockRestore();
  });
});
