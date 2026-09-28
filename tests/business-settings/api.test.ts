import { describe, it, expect, spyOn, beforeEach, afterEach } from "bun:test";
import * as authModule from "@/lib/auth";
import * as businessQueries from "@/lib/db/queries/business-settings";
import {
  getDefaultBusinessSettings,
  getDefaultLiveChatSettings,
  getBusinessSettingsByUserId,
  getLiveChatSettingsByUserId,
} from "@/lib/db/queries/business-settings";
import {
  DEFAULT_DAYS,
  DEFAULT_WELCOME_MESSAGE,
  DEFAULT_OFF_HOURS_MESSAGE,
  DEFAULT_TIMEZONE,
  businessSettings,
  liveChatSettings,
} from "@/lib/db/schema/business-settings";
import { GET as getBusinessSettingsRoute, PUT as putBusinessSettingsRoute } from "@/app/api/manage/business-settings/route";
import { GET as getLiveChatRoute, PUT as putLiveChatRoute } from "@/app/api/manage/live-chat-settings/route";
import { NextRequest } from "next/server";

describe("Business Settings Query & API Test Suite", () => {
  let getCurrentUserSpy: any;

  const mockUser = {
    id: "user-test-uuid",
    username: "business_tenant",
    email: "business@example.com",
    role: "business" as const,
  };

  afterEach(() => {
    getCurrentUserSpy?.mockRestore();
  });

  it("exports identical schema aliases for businessSettings and liveChatSettings", () => {
    expect(businessSettings).toBe(liveChatSettings);
    expect(getDefaultBusinessSettings).toBe(getDefaultLiveChatSettings);
    expect(getBusinessSettingsByUserId).toBe(getLiveChatSettingsByUserId);
  });

  it("getDefaultBusinessSettings returns standard operational defaults", () => {
    const defaults = getDefaultBusinessSettings("test-user-id");
    expect(defaults.userId).toBe("test-user-id");
    expect(defaults.welcomeEnabled).toBe(false);
    expect(defaults.welcomeMessage).toBe(DEFAULT_WELCOME_MESSAGE);
    expect(defaults.offHoursEnabled).toBe(false);
    expect(defaults.offHoursMessage).toBe(DEFAULT_OFF_HOURS_MESSAGE);
    expect(defaults.timezone).toBe(DEFAULT_TIMEZONE);
    expect(defaults.schedules).toEqual(DEFAULT_DAYS);
  });

  describe("Unauthenticated Access", () => {
    beforeEach(() => {
      getCurrentUserSpy = spyOn(authModule, "getCurrentUser").mockResolvedValue(null);
    });

    it("GET /api/manage/business-settings returns 401 when unauthenticated", async () => {
      const res = await getBusinessSettingsRoute();
      expect(res.status).toBe(401);
      const body = await res.json();
      expect(body.success).toBe(false);
      expect(body.error).toBe("Unauthorized");
    });

    it("GET /api/manage/live-chat-settings delegates to business-settings with exact behavior", async () => {
      const res = await getLiveChatRoute();
      expect(res.status).toBe(401);
      const body = await res.json();
      expect(body.success).toBe(false);
      expect(body.error).toBe("Unauthorized");
    });

    it("PUT /api/manage/business-settings returns 401 when unauthenticated", async () => {
      const req = new NextRequest("http://localhost:3000/api/manage/business-settings", {
        method: "PUT",
        body: JSON.stringify({ welcomeEnabled: true }),
      });
      const res = await putBusinessSettingsRoute(req);
      expect(res.status).toBe(401);
      const body = await res.json();
      expect(body.success).toBe(false);
    });

    it("PUT /api/manage/live-chat-settings delegates to business-settings with exact behavior", async () => {
      const req = new NextRequest("http://localhost:3000/api/manage/live-chat-settings", {
        method: "PUT",
        body: JSON.stringify({ welcomeEnabled: true }),
      });
      const res = await putLiveChatRoute(req);
      expect(res.status).toBe(401);
      const body = await res.json();
      expect(body.success).toBe(false);
    });
  });

  describe("Authenticated Operations", () => {
    beforeEach(() => {
      getCurrentUserSpy = spyOn(authModule, "getCurrentUser").mockResolvedValue(mockUser as any);
    });

    it("GET /api/manage/business-settings returns defaults when user has no custom settings", async () => {
      const querySpy = spyOn(businessQueries, "getBusinessSettingsByUserId").mockResolvedValue(undefined);

      const res = await getBusinessSettingsRoute();
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.success).toBe(true);
      expect(body.isCustomized).toBe(false);
      expect(body.settings.userId).toBe(mockUser.id);
      expect(body.settings.timezone).toBe(DEFAULT_TIMEZONE);

      querySpy.mockRestore();
    });

    it("PUT /api/manage/business-settings validates and upserts settings", async () => {
      const mockSavedSettings = {
        ...getDefaultBusinessSettings(mockUser.id),
        welcomeEnabled: true,
        welcomeMessage: "Custom Welcome Greeting",
      };
      const upsertSpy = spyOn(businessQueries, "upsertBusinessSettings").mockResolvedValue(mockSavedSettings as any);

      const req = new NextRequest("http://localhost:3000/api/manage/business-settings", {
        method: "PUT",
        body: JSON.stringify({
          welcomeEnabled: true,
          welcomeMessage: "Custom Welcome Greeting",
        }),
      });

      const res = await putBusinessSettingsRoute(req);
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.success).toBe(true);
      expect(body.settings.welcomeEnabled).toBe(true);
      expect(body.settings.welcomeMessage).toBe("Custom Welcome Greeting");
      expect(body.message).toBe("Business settings saved successfully");

      upsertSpy.mockRestore();
    });
  });
});
