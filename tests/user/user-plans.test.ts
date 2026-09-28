import { describe, it, expect, spyOn, beforeEach, afterEach } from "bun:test";
import * as authModule from "@/lib/auth";
import * as plansQueries from "@/lib/db/queries/plans";
import { GET as getUserPlansRoute, POST as postUserPlansRoute } from "@/app/api/user/plans/route";
import { POST as postAdminAssignPlanRoute } from "@/app/api/admin/plans/assign/route";
import type { Plan } from "@/lib/db/schema/plans";

describe("User-Side Plans Module & Active Plan Display", () => {
  const mockUser = {
    id: "user-123",
    username: "business_owner",
    email: "business@example.com",
    role: "business" as const,
  };

  const mockAdmin = {
    id: "admin-456",
    username: "admin_user",
    email: "admin@example.com",
    role: "admin" as const,
  };

  const mockStarterPlan: Plan = {
    id: "plan-starter-uuid",
    name: "Starter Growth",
    slug: "starter-growth",
    description: "Ideal for growing businesses",
    price: "999.00",
    currency: "INR",
    billingCycle: "monthly",
    trialDays: 14,
    maxWhatsappNumbers: 1,
    maxTeamMembers: 3,
    maxContacts: 2500,
    maxCampaigns: 25,
    maxMessages: 25000,
    features: { flow_builder: true, catalog_sync: true },
    isActive: true,
    isPublic: true,
    sortOrder: 1,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockProPlan: Plan = {
    id: "plan-pro-uuid",
    name: "Professional Pro",
    slug: "professional-pro",
    description: "Scale tier",
    price: "2499.00",
    currency: "INR",
    billingCycle: "monthly",
    trialDays: 0,
    maxWhatsappNumbers: 2,
    maxTeamMembers: 10,
    maxContacts: 25000,
    maxCampaigns: 100,
    maxMessages: 100000,
    features: { flow_builder: true, catalog_sync: true, ai_copilot: true },
    isActive: true,
    isPublic: true,
    sortOrder: 2,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockUsage = {
    contactsCount: 150,
    campaignsCount: 5,
    agentsCount: 2,
    whatsappNumbersCount: 1,
    messagesCount: 1200,
  };

  let getCurrentUserSpy: any;

  beforeEach(() => {
    getCurrentUserSpy = spyOn(authModule, "getCurrentUser").mockResolvedValue(mockUser as any);
  });

  afterEach(() => {
    getCurrentUserSpy?.mockRestore();
  });

  describe("GET /api/user/plans", () => {
    it("returns 401 Unauthorized if user is not authenticated", async () => {
      getCurrentUserSpy.mockResolvedValue(null);

      const res = await getUserPlansRoute();
      const body = await res.json();

      expect(res.status).toBe(401);
      expect(body.success).toBe(false);
      expect(body.error).toContain("Please sign in");
    });

    it("returns active plan, usage stats, and all available public plans for authenticated user", async () => {
      const getUsageSpy = spyOn(plansQueries, "getUserPlanWithUsage").mockResolvedValue({
        activePlan: mockStarterPlan,
        isCustomAssigned: false,
        usage: mockUsage,
      });

      const getPublicSpy = spyOn(plansQueries, "getActivePublicPlans").mockResolvedValue([
        mockStarterPlan,
        mockProPlan,
      ]);

      const res = await getUserPlansRoute();
      const body = await res.json();

      expect(res.status).toBe(200);
      expect(body.success).toBe(true);
      expect(body.data.activePlan.name).toBe("Starter Growth");
      expect(body.data.usage.contactsCount).toBe(150);
      expect(body.data.availablePlans).toHaveLength(2);

      getUsageSpy.mockRestore();
      getPublicSpy.mockRestore();
    });
  });

  describe("POST /api/user/plans", () => {
    it("returns 401 if user is not authenticated", async () => {
      getCurrentUserSpy.mockResolvedValue(null);

      const req = new Request("http://localhost/api/user/plans", {
        method: "POST",
        body: JSON.stringify({ planId: "plan-pro-uuid" }),
      });

      const res = await postUserPlansRoute(req);
      expect(res.status).toBe(401);
    });

    it("returns 400 if planId is missing from request body", async () => {
      const req = new Request("http://localhost/api/user/plans", {
        method: "POST",
        body: JSON.stringify({}),
      });

      const res = await postUserPlansRoute(req);
      const body = await res.json();

      expect(res.status).toBe(400);
      expect(body.error).toContain("Target plan ID is required");
    });

    it("returns 404 if selected plan does not exist", async () => {
      const getByIdSpy = spyOn(plansQueries, "getPlanById").mockResolvedValue(null as any);

      const req = new Request("http://localhost/api/user/plans", {
        method: "POST",
        body: JSON.stringify({ planId: "non-existent-uuid" }),
      });

      const res = await postUserPlansRoute(req);
      const body = await res.json();

      expect(res.status).toBe(404);
      expect(body.error).toContain("does not exist");

      getByIdSpy.mockRestore();
    });

    it("returns 400 if target plan is inactive", async () => {
      const inactivePlan = { ...mockProPlan, isActive: false };
      const getByIdSpy = spyOn(plansQueries, "getPlanById").mockResolvedValue(inactivePlan);

      const req = new Request("http://localhost/api/user/plans", {
        method: "POST",
        body: JSON.stringify({ planId: "plan-pro-uuid" }),
      });

      const res = await postUserPlansRoute(req);
      const body = await res.json();

      expect(res.status).toBe(400);
      expect(body.error).toContain("inactive");

      getByIdSpy.mockRestore();
    });

    it("successfully switches plan for user and returns success message", async () => {
      const getByIdSpy = spyOn(plansQueries, "getPlanById").mockResolvedValue(mockProPlan);
      const assignSpy = spyOn(plansQueries, "assignUserPlan").mockResolvedValue(mockProPlan);

      const req = new Request("http://localhost/api/user/plans", {
        method: "POST",
        body: JSON.stringify({ planId: "plan-pro-uuid" }),
      });

      const res = await postUserPlansRoute(req);
      const body = await res.json();

      expect(res.status).toBe(200);
      expect(body.success).toBe(true);
      expect(body.message).toContain('switched to "Professional Pro"');
      expect(body.data.name).toBe("Professional Pro");

      getByIdSpy.mockRestore();
      assignSpy.mockRestore();
    });
  });

  describe("POST /api/admin/plans/assign", () => {
    it("returns 403 if authenticated user is not an admin", async () => {
      getCurrentUserSpy.mockResolvedValue(mockUser as any); // Regular user, not admin

      const req = new Request("http://localhost/api/admin/plans/assign", {
        method: "POST",
        body: JSON.stringify({ userId: "user-123", planId: "plan-starter-uuid" }),
      });

      const res = await postAdminAssignPlanRoute(req);
      expect(res.status).toBe(403);
    });

    it("successfully assigns plan to tenant account when called by admin", async () => {
      getCurrentUserSpy.mockResolvedValue(mockAdmin as any);
      const getByIdSpy = spyOn(plansQueries, "getPlanById").mockResolvedValue(mockStarterPlan);
      const assignSpy = spyOn(plansQueries, "assignUserPlan").mockResolvedValue(mockStarterPlan);

      const req = new Request("http://localhost/api/admin/plans/assign", {
        method: "POST",
        body: JSON.stringify({ userId: "user-123", planId: "plan-starter-uuid" }),
      });

      const res = await postAdminAssignPlanRoute(req);
      const body = await res.json();

      expect(res.status).toBe(200);
      expect(body.success).toBe(true);
      expect(body.message).toContain('Assigned "Starter Growth" plan to tenant');

      getByIdSpy.mockRestore();
      assignSpy.mockRestore();
    });
  });
});
