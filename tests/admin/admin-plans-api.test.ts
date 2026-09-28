import { describe, it, expect, spyOn, beforeEach, afterEach } from "bun:test";
import * as authModule from "@/lib/auth";
import * as plansQueries from "@/lib/db/queries/plans";
import { GET as getPlansRoute, POST as postPlansRoute } from "@/app/api/admin/plans/route";
import {
  GET as getPlanByIdRoute,
  PATCH as patchPlanRoute,
  DELETE as deletePlanRoute,
} from "@/app/api/admin/plans/[id]/route";
import type { Plan } from "@/lib/db/schema/plans";

describe("Admin Plans REST API Endpoints", () => {
  const mockAdminUser = {
    id: "admin-1",
    username: "admin_user",
    email: "admin@example.com",
    role: "admin" as const,
  };

  const mockNonAdminUser = {
    id: "user-1",
    username: "regular_user",
    email: "user@example.com",
    role: "user" as const,
  };

  const samplePlan: Plan = {
    id: "plan-uuid-1",
    name: "Growth Plan",
    slug: "growth-plan",
    description: "Ideal for growing teams",
    price: "1499.00",
    currency: "INR",
    billingCycle: "monthly",
    trialDays: 7,
    maxWhatsappNumbers: 2,
    maxTeamMembers: 5,
    maxContacts: 5000,
    maxCampaigns: 50,
    maxMessages: 25000,
    features: { broadcast: true, analytics: true },
    isActive: true,
    isPublic: true,
    sortOrder: 1,
    createdAt: new Date("2026-01-01T00:00:00Z"),
    updatedAt: new Date("2026-01-01T00:00:00Z"),
  };

  let getCurrentUserSpy: any;

  beforeEach(() => {
    getCurrentUserSpy = spyOn(authModule, "getCurrentUser").mockResolvedValue(mockAdminUser as any);
  });

  afterEach(() => {
    getCurrentUserSpy?.mockRestore();
  });

  describe("GET /api/admin/plans", () => {
    it("rejects unauthorized access if user is not an admin", async () => {
      getCurrentUserSpy.mockResolvedValue(mockNonAdminUser as any);

      const res = await getPlansRoute();
      const body = await res.json();

      expect(res.status).toBe(403);
      expect(body.success).toBe(false);
      expect(body.error).toContain("Admin privileges required");
    });

    it("returns list of plans successfully for admin user", async () => {
      const getAllSpy = spyOn(plansQueries, "getAllPlans").mockResolvedValue([samplePlan]);

      const res = await getPlansRoute();
      const body = await res.json();

      expect(res.status).toBe(200);
      expect(body.success).toBe(true);
      expect(body.data).toHaveLength(1);
      expect(body.data[0].slug).toBe("growth-plan");

      getAllSpy.mockRestore();
    });
  });

  describe("POST /api/admin/plans", () => {
    it("rejects creation if user is not an admin", async () => {
      getCurrentUserSpy.mockResolvedValue(mockNonAdminUser as any);

      const req = new Request("http://localhost/api/admin/plans", {
        method: "POST",
        body: JSON.stringify({ name: "Test Plan" }),
      });

      const res = await postPlansRoute(req);
      expect(res.status).toBe(403);
    });

    it("validates required name field", async () => {
      const req = new Request("http://localhost/api/admin/plans", {
        method: "POST",
        body: JSON.stringify({ name: "" }),
      });

      const res = await postPlansRoute(req);
      const body = await res.json();

      expect(res.status).toBe(400);
      expect(body.error).toContain("Plan name is required");
    });

    it("validates allowed billing cycles", async () => {
      const req = new Request("http://localhost/api/admin/plans", {
        method: "POST",
        body: JSON.stringify({
          name: "Invalid Cycle Plan",
          billingCycle: "biweekly",
        }),
      });

      const res = await postPlansRoute(req);
      const body = await res.json();

      expect(res.status).toBe(400);
      expect(body.error).toContain("Invalid billing cycle");
    });

    it("detects existing slug conflict", async () => {
      const getSlugSpy = spyOn(plansQueries, "getPlanBySlug").mockResolvedValue(samplePlan);

      const req = new Request("http://localhost/api/admin/plans", {
        method: "POST",
        body: JSON.stringify({
          name: "Growth Plan",
          slug: "growth-plan",
        }),
      });

      const res = await postPlansRoute(req);
      const body = await res.json();

      expect(res.status).toBe(400);
      expect(body.error).toContain('slug "growth-plan" already exists');

      getSlugSpy.mockRestore();
    });

    it("successfully creates a new plan conforming to schema", async () => {
      const getSlugSpy = spyOn(plansQueries, "getPlanBySlug").mockResolvedValue(null);
      let capturedNewPlan: any = null;

      const createSpy = spyOn(plansQueries, "createPlan").mockImplementation(async (data) => {
        capturedNewPlan = data;
        return {
          ...samplePlan,
          ...data,
          id: "new-plan-id",
          createdAt: new Date(),
          updatedAt: new Date(),
        };
      });

      const payload = {
        name: "Enterprise Plus",
        slug: "enterprise-plus",
        description: "Scale tier",
        price: 9999,
        currency: "INR",
        billingCycle: "yearly",
        trialDays: 30,
        maxWhatsappNumbers: 10,
        maxTeamMembers: 50,
        maxContacts: 100000,
        maxCampaigns: 200,
        maxMessages: 500000,
        features: { enterprise_sso: true },
        isActive: true,
        isPublic: true,
        sortOrder: 5,
      };

      const req = new Request("http://localhost/api/admin/plans", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      const res = await postPlansRoute(req);
      const body = await res.json();

      expect(res.status).toBe(200);
      expect(body.success).toBe(true);
      expect(body.data.id).toBe("new-plan-id");
      expect(capturedNewPlan.name).toBe("Enterprise Plus");
      expect(capturedNewPlan.price).toBe("9999.00");
      expect(capturedNewPlan.billingCycle).toBe("yearly");
      expect(capturedNewPlan.trialDays).toBe(30);

      getSlugSpy.mockRestore();
      createSpy.mockRestore();
    });

    it("auto-generates unique slug when colliding with existing plan if no custom slug was provided", async () => {
      // Mock existing plan for the initial slug
      let checkCount = 0;
      const getSlugSpy = spyOn(plansQueries, "getPlanBySlug").mockImplementation(async (slug) => {
        checkCount++;
        if (slug === "growth-plan" || checkCount === 1) {
          return samplePlan;
        }
        return null;
      });

      let capturedNewPlan: any = null;
      const createSpy = spyOn(plansQueries, "createPlan").mockImplementation(async (data) => {
        capturedNewPlan = data;
        return {
          ...samplePlan,
          ...data,
          id: "auto-slug-id",
        };
      });

      const req = new Request("http://localhost/api/admin/plans", {
        method: "POST",
        body: JSON.stringify({
          name: "Growth Plan", // No custom slug
          price: "1500",
        }),
      });

      const res = await postPlansRoute(req);
      const body = await res.json();

      expect(res.status).toBe(200);
      expect(body.success).toBe(true);
      expect(capturedNewPlan.slug).toBe("growth-plan-1");

      getSlugSpy.mockRestore();
      createSpy.mockRestore();
    });

    it("handles unlimited messages string or empty string correctly as null", async () => {
      const getSlugSpy = spyOn(plansQueries, "getPlanBySlug").mockResolvedValue(null);
      let capturedNewPlan: any = null;
      const createSpy = spyOn(plansQueries, "createPlan").mockImplementation(async (data) => {
        capturedNewPlan = data;
        return { ...samplePlan, ...data, id: "unlimited-plan-id" };
      });

      const req = new Request("http://localhost/api/admin/plans", {
        method: "POST",
        body: JSON.stringify({
          name: "Unlimited Messages Tier",
          maxMessages: "unlimited",
          price: "4999",
        }),
      });

      const res = await postPlansRoute(req);
      const body = await res.json();

      expect(res.status).toBe(200);
      expect(body.success).toBe(true);
      expect(capturedNewPlan.maxMessages).toBeNull();

      getSlugSpy.mockRestore();
      createSpy.mockRestore();
    });
  });

  describe("GET /api/admin/plans/[id]", () => {
    it("returns 404 if plan does not exist", async () => {
      const getByIdSpy = spyOn(plansQueries, "getPlanById").mockResolvedValue(null);

      const req = new Request("http://localhost/api/admin/plans/unknown-id");
      const res = await getPlanByIdRoute(req, {
        params: Promise.resolve({ id: "unknown-id" }),
      });
      const body = await res.json();

      expect(res.status).toBe(404);
      expect(body.error).toContain("Plan not found");

      getByIdSpy.mockRestore();
    });

    it("returns plan data when found", async () => {
      const getByIdSpy = spyOn(plansQueries, "getPlanById").mockResolvedValue(samplePlan);

      const req = new Request("http://localhost/api/admin/plans/plan-uuid-1");
      const res = await getPlanByIdRoute(req, {
        params: Promise.resolve({ id: "plan-uuid-1" }),
      });
      const body = await res.json();

      expect(res.status).toBe(200);
      expect(body.success).toBe(true);
      expect(body.data.name).toBe("Growth Plan");

      getByIdSpy.mockRestore();
    });
  });

  describe("PATCH /api/admin/plans/[id]", () => {
    it("prevents changing slug to another existing plan's slug", async () => {
      const getByIdSpy = spyOn(plansQueries, "getPlanById").mockResolvedValue(samplePlan);
      const getSlugSpy = spyOn(plansQueries, "getPlanBySlug").mockResolvedValue({
        ...samplePlan,
        id: "different-id",
        slug: "taken-slug",
      });

      const req = new Request("http://localhost/api/admin/plans/plan-uuid-1", {
        method: "PATCH",
        body: JSON.stringify({ slug: "taken-slug" }),
      });

      const res = await patchPlanRoute(req, {
        params: Promise.resolve({ id: "plan-uuid-1" }),
      });
      const body = await res.json();

      expect(res.status).toBe(400);
      expect(body.error).toContain('Slug "taken-slug" is already taken');

      getByIdSpy.mockRestore();
      getSlugSpy.mockRestore();
    });

    it("updates plan fields and quotas properly", async () => {
      const getByIdSpy = spyOn(plansQueries, "getPlanById").mockResolvedValue(samplePlan);
      let capturedUpdate: any = null;

      const updateSpy = spyOn(plansQueries, "updatePlan").mockImplementation(async (id, data) => {
        capturedUpdate = data;
        return {
          ...samplePlan,
          ...data,
          updatedAt: new Date(),
        };
      });

      const patchData = {
        name: "Growth Plan Plus",
        price: 1999,
        maxContacts: 10000,
        isActive: false,
      };

      const req = new Request("http://localhost/api/admin/plans/plan-uuid-1", {
        method: "PATCH",
        body: JSON.stringify(patchData),
      });

      const res = await patchPlanRoute(req, {
        params: Promise.resolve({ id: "plan-uuid-1" }),
      });
      const body = await res.json();

      expect(res.status).toBe(200);
      expect(body.success).toBe(true);
      expect(capturedUpdate.name).toBe("Growth Plan Plus");
      expect(capturedUpdate.price).toBe("1999.00");
      expect(capturedUpdate.maxContacts).toBe(10000);
      expect(capturedUpdate.isActive).toBe(false);

      getByIdSpy.mockRestore();
      updateSpy.mockRestore();
    });
  });

  describe("DELETE /api/admin/plans/[id]", () => {
    it("returns 404 when attempting to delete non-existent plan", async () => {
      const getByIdSpy = spyOn(plansQueries, "getPlanById").mockResolvedValue(null);

      const req = new Request("http://localhost/api/admin/plans/ghost-id", {
        method: "DELETE",
      });

      const res = await deletePlanRoute(req, {
        params: Promise.resolve({ id: "ghost-id" }),
      });
      const body = await res.json();

      expect(res.status).toBe(404);
      expect(body.error).toContain("Plan not found");

      getByIdSpy.mockRestore();
    });

    it("successfully deletes an existing plan", async () => {
      const getByIdSpy = spyOn(plansQueries, "getPlanById").mockResolvedValue(samplePlan);
      const deleteSpy = spyOn(plansQueries, "deletePlan").mockResolvedValue(true);

      const req = new Request("http://localhost/api/admin/plans/plan-uuid-1", {
        method: "DELETE",
      });

      const res = await deletePlanRoute(req, {
        params: Promise.resolve({ id: "plan-uuid-1" }),
      });
      const body = await res.json();

      expect(res.status).toBe(200);
      expect(body.success).toBe(true);
      expect(body.message).toContain('deleted successfully');

      getByIdSpy.mockRestore();
      deleteSpy.mockRestore();
    });
  });
});
