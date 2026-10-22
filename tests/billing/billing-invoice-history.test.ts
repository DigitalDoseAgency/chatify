import { describe, it, expect } from "bun:test";
import fs from "fs";
import path from "path";

describe("User-Side Billing & Invoices Tab with Complete Plan Activity History", () => {
  const clientPath = path.join(
    process.cwd(),
    "components/plans/UserPlansClient.tsx"
  );
  const schemaPath = path.join(
    process.cwd(),
    "lib/db/schema/subscriptions.ts"
  );
  const queriesPath = path.join(
    process.cwd(),
    "lib/db/queries/subscriptions.ts"
  );

  describe("1. Schema & Database Queries for Plan Activities", () => {
    it("should export planActivities table definition in schema/subscriptions.ts", () => {
      const content = fs.readFileSync(schemaPath, "utf-8");
      expect(content).toContain("planActivities");
      expect(content).toContain("plan_activities");
    });

    it("should export recordPlanActivity and getUserPlanActivities in queries/subscriptions.ts", () => {
      const content = fs.readFileSync(queriesPath, "utf-8");
      expect(content).toContain("recordPlanActivity");
      expect(content).toContain("getUserPlanActivities");
    });
  });

  describe("2. UserPlansClient Billing & Invoices Tab Presentation", () => {
    it("should display current payment amount and recurring rate (how much they pay currently)", () => {
      const content = fs.readFileSync(clientPath, "utf-8");
      expect(content).toContain("Current Recurring Payment");
      expect(content).toContain("Total Paid to Date");
      expect(content).toContain("Next Scheduled Debit");
    });

    it("should render complete plan activity history in the billing & invoices tab", () => {
      const content = fs.readFileSync(clientPath, "utf-8");
      expect(content).toContain("Plan Activity & History");
      expect(content).toContain("activities");
    });

    it("should display invoice history with status, amounts, and receipt links", () => {
      const content = fs.readFileSync(clientPath, "utf-8");
      expect(content).toContain("Invoice History");
      expect(content).toContain("amountPaid");
      expect(content).toContain("Download PDF");
    });

    it("should display how many paid and paid amount history", () => {
      const content = fs.readFileSync(clientPath, "utf-8");
      expect(content).toContain("Paid Amount");
      expect(content).toContain("Payments Paid");
      expect(content).toContain("Total Amount Settled");
    });
  });

  describe("3. Design Standards & Compliance", () => {
    it("should not use forbidden black colors in UserPlansClient.tsx", () => {
      const content = fs.readFileSync(clientPath, "utf-8");
      expect(content).not.toContain("text-slate-900");
      expect(content).not.toContain("bg-slate-900");
      expect(content).not.toContain("bg-slate-950");
      expect(content).not.toContain("bg-black");
    });

    it("should use WhatsApp brand green (#008069)", () => {
      const content = fs.readFileSync(clientPath, "utf-8");
      expect(content).toContain("#008069");
    });
  });
});
