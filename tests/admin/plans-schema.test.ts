import { describe, it, expect, spyOn } from "bun:test";
import { db } from "@/lib/db";
import {
  plans,
  type Plan,
  type NewPlan,
  type BillingCycle,
} from "@/lib/db/schema/plans";
import {
  getAllPlans,
  getActivePublicPlans,
  getPlanById,
  getPlanBySlug,
  createPlan,
  updatePlan,
  deletePlan,
} from "@/lib/db/queries/plans";

describe("Plans Schema and Drizzle ORM Definitions", () => {
  it("exports plans table with all specified columns and metadata", () => {
    expect(plans).toBeDefined();
    expect(plans.id).toBeDefined();
    expect(plans.name).toBeDefined();
    expect(plans.slug).toBeDefined();
    expect(plans.description).toBeDefined();
    expect(plans.price).toBeDefined();
    expect(plans.currency).toBeDefined();
    expect(plans.billingCycle).toBeDefined();
    expect(plans.trialDays).toBeDefined();
    expect(plans.maxWhatsappNumbers).toBeDefined();
    expect(plans.maxTeamMembers).toBeDefined();
    expect(plans.maxContacts).toBeDefined();
    expect(plans.maxCampaigns).toBeDefined();
    expect(plans.maxMessages).toBeDefined();
    expect(plans.features).toBeDefined();
    expect(plans.isActive).toBeDefined();
    expect(plans.isPublic).toBeDefined();
    expect(plans.sortOrder).toBeDefined();
    expect(plans.createdAt).toBeDefined();
    expect(plans.updatedAt).toBeDefined();
  });

  it("validates typing and structure for Plan and NewPlan", () => {
    const samplePlan: Plan = {
      id: "11111111-1111-1111-1111-111111111111",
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
      maxCampaigns: 20,
      maxMessages: 10000,
      features: { flows: true, catalog: true },
      isActive: true,
      isPublic: true,
      sortOrder: 1,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    expect(samplePlan.name).toBe("Starter Growth");
    expect(samplePlan.billingCycle).toBe("monthly");
    expect(samplePlan.price).toBe("999.00");
    expect(samplePlan.currency).toBe("INR");
  });

  describe("Plans Query Helpers", () => {
    it("getAllPlans returns ordered plans list", async () => {
      const mockList = [
        {
          id: "p1",
          name: "Free Trial",
          slug: "free-trial",
          price: "0.00",
          currency: "INR",
          billingCycle: "monthly" as const,
          trialDays: 14,
          maxWhatsappNumbers: 1,
          maxTeamMembers: 1,
          maxContacts: 500,
          maxCampaigns: 5,
          maxMessages: 250,
          features: {},
          isActive: true,
          isPublic: true,
          sortOrder: 0,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];

      const selectSpy = spyOn(db, "select").mockReturnValue({
        from: () => ({
          orderBy: () => Promise.resolve(mockList),
        }),
      } as any);

      const result = await getAllPlans();
      expect(result).toHaveLength(1);
      expect(result[0].slug).toBe("free-trial");

      selectSpy.mockRestore();
    });

    it("getPlanBySlug returns single matched plan", async () => {
      const mockPlan = {
        id: "p2",
        name: "Pro Tier",
        slug: "pro-tier",
        price: "2499.00",
        currency: "INR",
        billingCycle: "monthly" as const,
        trialDays: 0,
        maxWhatsappNumbers: 2,
        maxTeamMembers: 10,
        maxContacts: 25000,
        maxCampaigns: 100,
        maxMessages: 50000,
        features: { ai: true },
        isActive: true,
        isPublic: true,
        sortOrder: 2,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const selectSpy = spyOn(db, "select").mockReturnValue({
        from: () => ({
          where: () => ({
            limit: () => Promise.resolve([mockPlan]),
          }),
        }),
      } as any);

      const result = await getPlanBySlug("pro-tier");
      expect(result).toBeDefined();
      expect(result?.name).toBe("Pro Tier");
      expect(result?.price).toBe("2499.00");

      selectSpy.mockRestore();
    });
  });
});
