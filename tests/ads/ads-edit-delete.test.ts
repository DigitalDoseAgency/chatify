import { describe, it, expect, mock, beforeEach } from "bun:test";
import fs from "fs";
import path from "path";
import { NextRequest } from "next/server";

// Mock auth
let mockCurrentUser: any = null;
mock.module("@/lib/auth", () => ({
  getCurrentUser: async () => mockCurrentUser,
  getEffectiveUserId: (user: any) => user?.tenantUserId || user?.id,
}));

import {
  GET as adGet,
  PATCH as adPatch,
  DELETE as adDelete,
} from "@/app/api/whatsapp/ads/[id]/route";
import {
  convertMajorToSmallestUnit,
  convertSmallestToMajorUnit,
} from "@/lib/meta/ads-currency";

describe("Ads Module: Edit & Delete Ad Features", () => {
  beforeEach(() => {
    mockCurrentUser = null;
  });

  describe("API Route Security & Validation (/api/whatsapp/ads/[id])", () => {
    it("should return 401 when unauthenticated on GET", async () => {
      const req = new NextRequest("http://localhost:3000/api/whatsapp/ads/test-id", {
        method: "GET",
      });
      const res = await adGet(req, { params: Promise.resolve({ id: "test-id" }) });
      expect(res.status).toBe(401);
      const json = await res.json();
      expect(json.success).toBe(false);
    });

    it("should return 401 when unauthenticated on PATCH", async () => {
      const req = new NextRequest("http://localhost:3000/api/whatsapp/ads/test-id", {
        method: "PATCH",
        body: JSON.stringify({ name: "Updated Name" }),
      });
      const res = await adPatch(req, { params: Promise.resolve({ id: "test-id" }) });
      expect(res.status).toBe(401);
      const json = await res.json();
      expect(json.success).toBe(false);
    });

    it("should return 401 when unauthenticated on DELETE", async () => {
      const req = new NextRequest("http://localhost:3000/api/whatsapp/ads/test-id", {
        method: "DELETE",
      });
      const res = await adDelete(req, { params: Promise.resolve({ id: "test-id" }) });
      expect(res.status).toBe(401);
      const json = await res.json();
      expect(json.success).toBe(false);
    });

    it("should return 403 when user is an agent on PATCH", async () => {
      mockCurrentUser = { id: "agent-1", role: "agent" };
      const req = new NextRequest("http://localhost:3000/api/whatsapp/ads/test-id", {
        method: "PATCH",
        body: JSON.stringify({ name: "Updated Name" }),
      });
      const res = await adPatch(req, { params: Promise.resolve({ id: "test-id" }) });
      expect(res.status).toBe(403);
      const json = await res.json();
      expect(json.success).toBe(false);
    });

    it("should return 403 when user is an agent on DELETE", async () => {
      mockCurrentUser = { id: "agent-1", role: "agent" };
      const req = new NextRequest("http://localhost:3000/api/whatsapp/ads/test-id", {
        method: "DELETE",
      });
      const res = await adDelete(req, { params: Promise.resolve({ id: "test-id" }) });
      expect(res.status).toBe(403);
      const json = await res.json();
      expect(json.success).toBe(false);
    });
  });

  describe("Currency Unit Conversions", () => {
    it("should correctly convert INR major currency to paise", () => {
      expect(convertMajorToSmallestUnit(500, "INR")).toBe(50000);
      expect(convertMajorToSmallestUnit("150.50", "INR")).toBe(15050);
      expect(convertMajorToSmallestUnit(0, "INR")).toBe(0);
    });

    it("should correctly convert USD major currency to cents", () => {
      expect(convertMajorToSmallestUnit(25, "USD")).toBe(2500);
      expect(convertMajorToSmallestUnit("19.99", "USD")).toBe(1999);
    });

    it("should correctly convert zero-decimal currencies (JPY)", () => {
      expect(convertMajorToSmallestUnit(1000, "JPY")).toBe(1000);
      expect(convertSmallestToMajorUnit(1000, "JPY")).toBe(1000);
    });

    it("should correctly convert paise / cents back to major units", () => {
      expect(convertSmallestToMajorUnit(50000, "INR")).toBe(500);
      expect(convertSmallestToMajorUnit(2500, "USD")).toBe(25);
      expect(convertSmallestToMajorUnit(null, "USD")).toBe(0);
    });
  });

  describe("Component & Modal Integration", () => {
    it("should ensure EditAdModal component file exists and contains essential form fields", () => {
      const filePath = path.join(process.cwd(), "components/ads/EditAdModal.tsx");
      expect(fs.existsSync(filePath)).toBe(true);
      const content = fs.readFileSync(filePath, "utf-8");
      expect(content).toContain("Edit Meta Ad Campaign");
      expect(content).toContain("Daily Budget");
      expect(content).toContain("Creative Image");
      expect(content).toContain("WhatsApp Experience");
      expect(content).toContain("Save Changes");
    });

    it("should ensure DeleteAdModal component file exists and contains confirmation safeguards", () => {
      const filePath = path.join(process.cwd(), "components/ads/DeleteAdModal.tsx");
      expect(fs.existsSync(filePath)).toBe(true);
      const content = fs.readFileSync(filePath, "utf-8");
      expect(content).toContain("Delete Campaign");
      expect(content).toContain("Delete Permanently");
      expect(content).toContain("Deletion Scope");
    });

    it("should verify AdsTable integrates Edit and Delete actions", () => {
      const filePath = path.join(process.cwd(), "components/ads/AdsTable.tsx");
      const content = fs.readFileSync(filePath, "utf-8");
      expect(content).toContain("<EditAdModal");
      expect(content).toContain("<DeleteAdModal");
      expect(content).toContain("title=\"Edit campaign name, daily budget, and ad creative\"");
      expect(content).toContain("title=\"Delete campaign and ads permanently from Meta\"");
    });

    it("should verify IndividualAdsView integrates Edit and Delete actions", () => {
      const filePath = path.join(process.cwd(), "components/ads/AdsViews.tsx");
      const content = fs.readFileSync(filePath, "utf-8");
      expect(content).toContain("title=\"Edit ad copy, creative, and budget\"");
      expect(content).toContain("title=\"Delete ad permanently from Meta\"");
      expect(content).toContain("<EditAdModal");
      expect(content).toContain("<DeleteAdModal");
    });

    it("should verify MetaFullDetailsModal includes quick edit and delete triggers", () => {
      const filePath = path.join(process.cwd(), "components/ads/MetaFullDetailsModal.tsx");
      const content = fs.readFileSync(filePath, "utf-8");
      expect(content).toContain("onEditAd");
      expect(content).toContain("onDeleteAd");
      expect(content).toContain("title=\"Edit ad campaign copy and budget\"");
      expect(content).toContain("title=\"Delete ad permanently from Meta\"");
    });

    it("should verify AdCreationWizard integrates Carousel Multi-Image creation and batch upload", () => {
      const filePath = path.join(process.cwd(), "components/ads/AdCreationWizard.tsx");
      const content = fs.readFileSync(filePath, "utf-8");
      expect(content).toContain("Carousel (Multiple Images)");
      expect(content).toContain("Carousel Cards Manager");
      expect(content).toContain("Batch Upload Images");
      expect(content).toContain("handleBatchImageUpload");
      expect(content).toContain("carouselCards");
    });

    it("should verify EditAdModal integrates Carousel Multi-Image editing and card management", () => {
      const filePath = path.join(process.cwd(), "components/ads/EditAdModal.tsx");
      const content = fs.readFileSync(filePath, "utf-8");
      expect(content).toContain("Carousel (Multiple Images)");
      expect(content).toContain("Carousel Cards");
      expect(content).toContain("Upload Multiple Images");
      expect(content).toContain("handleBatchImageUpload");
      expect(content).toContain("carouselCards");
    });

    it("should verify MetaFullDetailsModal showcases Carousel Cards when present", () => {
      const filePath = path.join(process.cwd(), "components/ads/MetaFullDetailsModal.tsx");
      const content = fs.readFileSync(filePath, "utf-8");
      expect(content).toContain("Carousel Cards");
      expect(content).toContain("Meta Carousel Multi-Image");
    });
  });
});

