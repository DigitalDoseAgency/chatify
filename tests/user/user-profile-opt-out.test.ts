import { describe, it, expect, spyOn, beforeEach } from "bun:test";
import * as authModule from "@/lib/auth";
import * as userQueries from "@/lib/db/queries/users";
import { GET, PATCH } from "@/app/api/user/profile/route";

describe("User Profile API - Opt-Out Keywords Management", () => {
  const mockSessionUser = {
    id: "user-test-777",
    username: "brand_owner",
    email: "owner@brand.com",
    role: "business" as const,
  };

  const mockDbUser = {
    id: "user-test-777",
    username: "brand_owner",
    email: "owner@brand.com",
    phoneNumber: "+15551234567",
    role: "business",
    status: "active",
    planId: null,
    optOutKeywords: ["STOP", "UNSUBSCRIBE"],
    optOutMessage:
      "You have been successfully unsubscribed and will no longer receive messages from us. If you ever need assistance or wish to reconnect in the future, please feel free to message us anytime. Have a wonderful day!",
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(() => {
    spyOn(authModule, "getCurrentUser").mockResolvedValue(mockSessionUser as any);
    spyOn(userQueries, "getUserById").mockResolvedValue(mockDbUser as any);
  });

  it("GET /api/user/profile returns user's optOutKeywords and optOutMessage", async () => {
    const res = await GET();
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.data.optOutKeywords).toEqual(["STOP", "UNSUBSCRIBE"]);
    expect(body.data.optOutMessage).toContain("successfully unsubscribed");
  });

  it("PATCH /api/user/profile updates optOutKeywords and optOutMessage", async () => {
    const updateSpy = spyOn(userQueries, "updateUser").mockResolvedValue({
      ...mockDbUser,
      optOutKeywords: ["STOP", "UNSUBSCRIBE", "HALT", "CANCEL"],
      optOutMessage: "Custom unsubscribe confirmation text.",
    } as any);

    const req = new Request("http://localhost:3000/api/user/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        optOutKeywords: ["stop", "UNSUBSCRIBE", "halt", "cancel", "stop"],
        optOutMessage: "Custom unsubscribe confirmation text.",
      }),
    });

    const res = await PATCH(req);
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body.success).toBe(true);
    expect(updateSpy).toHaveBeenCalledWith(
      "user-test-777",
      expect.objectContaining({
        optOutKeywords: ["STOP", "UNSUBSCRIBE", "HALT", "CANCEL"],
        optOutMessage: "Custom unsubscribe confirmation text.",
      })
    );
    expect(body.data.optOutKeywords).toEqual(["STOP", "UNSUBSCRIBE", "HALT", "CANCEL"]);
    expect(body.data.optOutMessage).toBe("Custom unsubscribe confirmation text.");
  });
});
