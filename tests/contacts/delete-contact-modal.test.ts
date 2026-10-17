import { describe, it, expect } from "bun:test";
import fs from "fs";
import path from "path";

describe("Contacts Module: Delete Confirmation Modal", () => {
  describe("1. DeleteContactModal Component Contract", () => {
    it("should verify DeleteContactModal exists and defines proper props", () => {
      const modalPath = path.join(
        process.cwd(),
        "components/contacts/DeleteContactModal.tsx"
      );
      expect(fs.existsSync(modalPath)).toBe(true);

      const content = fs.readFileSync(modalPath, "utf-8");
      expect(content).toContain("isOpen");
      expect(content).toContain("onClose");
      expect(content).toContain("onConfirm");
      expect(content).toContain("Cancel");
      expect(content).toContain("Delete");
    });
  });

  describe("2. ContactsClient Modal Integration", () => {
    it("should verify ContactsClient uses DeleteContactModal and does not use window.confirm", () => {
      const clientPath = path.join(
        process.cwd(),
        "components/contacts/ContactsClient.tsx"
      );
      const content = fs.readFileSync(clientPath, "utf-8");

      expect(content).toContain("DeleteContactModal");
      expect(content).not.toContain("window.confirm");
    });
  });

  describe("3. AgentContactsClient Modal Integration", () => {
    it("should verify AgentContactsClient uses DeleteContactModal and does not use window.confirm", () => {
      const clientPath = path.join(
        process.cwd(),
        "components/agent/AgentContactsClient.tsx"
      );
      const content = fs.readFileSync(clientPath, "utf-8");

      expect(content).toContain("DeleteContactModal");
      expect(content).not.toContain("window.confirm");
    });
  });
});
