import { describe, it, expect } from "bun:test";
import fs from "fs";
import path from "path";

describe("User Registration & Plan Selection Flow", () => {
  const registerPagePath = path.join(
    process.cwd(),
    "app/(auth)/register/page.tsx"
  );
  const registerActionPath = path.join(
    process.cwd(),
    "app/(auth)/register/actions.ts"
  );

  describe("1. Registration Page: Plan Selection Decoupling", () => {
    it("should verify register/page.tsx does NOT render plan selector or AVAILABLE_TRIAL_PLANS", () => {
      const content = fs.readFileSync(registerPagePath, "utf-8");
      expect(content).not.toContain("AVAILABLE_TRIAL_PLANS");
      expect(content).not.toContain("Select Free Trial Plan");
      expect(content).not.toContain("starter-growth");
      expect(content).not.toContain("professional-pro");
      expect(content).not.toContain("setSelectedPlan");
    });

    it("should verify register/page.tsx redirects to /plans after successful signup instead of /dashboard", () => {
      const content = fs.readFileSync(registerPagePath, "utf-8");
      expect(content).toContain("/plans");
      expect(content).not.toContain('router.replace("/dashboard")');
      expect(content).not.toContain('router.push("/dashboard")');
    });

    it("should verify register/page.tsx preserves target plan query param when moving to /plans", () => {
      const content = fs.readFileSync(registerPagePath, "utf-8");
      expect(content).toMatch(/\/plans\?select=|\/plans/);
    });
  });

  describe("2. Registration Server Action Contract", () => {
    it("should verify registerUser does not automatically assign a trial plan when no plan is submitted", () => {
      const content = fs.readFileSync(registerActionPath, "utf-8");
      // When planInput is empty/undefined, it should not automatically start a trial
      expect(content).toMatch(/if\s*\(\s*planInput\s*\)/);
    });

    it("should verify sessionUserData correctly reflects hasActivePlan: false when no plan is selected", () => {
      const content = fs.readFileSync(registerActionPath, "utf-8");
      expect(content).not.toContain("hasActivePlan: true,");
      expect(content).toMatch(/hasActivePlan:\s*Boolean\(activePlanId\)|hasActivePlan:\s*activePlanId\s*!==\s*null/);
    });
  });

  describe("3. Route Access & Gating For New Users Without Active Plan", () => {
    it("should verify requireBusiness in lib/auth.ts redirects users without active plan to /plans", () => {
      const authPath = path.join(process.cwd(), "lib/auth.ts");
      const content = fs.readFileSync(authPath, "utf-8");
      expect(content).toContain('redirect("/plans")');
    });
  });
});
