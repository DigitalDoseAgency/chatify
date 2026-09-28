import { describe, it, expect, spyOn } from "bun:test";
import { db } from "@/lib/db";
import { getUserByUsernameOrEmail } from "@/lib/db/queries/users";
import { loginUser } from "@/app/(auth)/login/actions";
import { registerUser } from "@/app/(auth)/register/actions";

describe("Auth Performance & Query Optimization Tests", () => {
  describe("getUserByUsernameOrEmail", () => {
    it("returns user when query returns matched record", async () => {
      const mockUser = {
        id: "11111111-1111-1111-1111-111111111111",
        username: "johndoe",
        email: "john@example.com",
        phoneNumber: null,
        password: "hashedpassword",
        role: "user" as const,
        status: "active" as const,
        createdAt: new Date(),
        updatedAt: null,
      };

      const selectSpy = spyOn(db, "select").mockReturnValue({
        from: () => ({
          where: () => ({
            limit: () => Promise.resolve([mockUser]),
          }),
        }),
      } as any);

      const result = await getUserByUsernameOrEmail("johndoe");
      expect(result).toBeDefined();
      expect(result?.username).toBe("johndoe");
      expect(result?.email).toBe("john@example.com");

      selectSpy.mockRestore();
    });

    it("returns undefined cleanly when no user is found", async () => {
      const selectSpy = spyOn(db, "select").mockReturnValue({
        from: () => ({
          where: () => ({
            limit: () => Promise.resolve([]),
          }),
        }),
      } as any);

      const result = await getUserByUsernameOrEmail("nonexistent");
      expect(result).toBeUndefined();

      selectSpy.mockRestore();
    });
  });

  describe("loginUser fast validation paths", () => {
    it("rejects missing username immediately without database query", async () => {
      const formData = new FormData();
      formData.set("password", "ValidPass123!");
      const result = await loginUser(formData);
      expect(result.success).toBe(false);
      expect(result.error).toBe("Please enter both username and password.");
    });

    it("rejects missing password immediately without database query", async () => {
      const formData = new FormData();
      formData.set("username", "testuser");
      const result = await loginUser(formData);
      expect(result.success).toBe(false);
      expect(result.error).toBe("Please enter both username and password.");
    });

    it("prevents Bcrypt DoS on passwords over 72 characters", async () => {
      const formData = new FormData();
      formData.set("username", "testuser");
      formData.set("password", "A".repeat(73));
      const result = await loginUser(formData);
      expect(result.success).toBe(false);
      expect(result.error).toContain("exceeds maximum allowable length");
    });
  });

  describe("registerUser fast validation paths", () => {
    it("rejects mismatched passwords before database query", async () => {
      const formData = new FormData();
      formData.set("username", "newuser");
      formData.set("email", "newuser@example.com");
      formData.set("password", "Password123!");
      formData.set("confirmPassword", "DifferentPassword123!");
      const result = await registerUser(formData);
      expect(result.success).toBe(false);
      expect(result.error).toBe("Passwords do not match.");
    });

    it("rejects weak password without numbers or letters immediately", async () => {
      const formData = new FormData();
      formData.set("username", "newuser");
      formData.set("email", "newuser@example.com");
      formData.set("password", "justletters");
      formData.set("confirmPassword", "justletters");
      const result = await registerUser(formData);
      expect(result.success).toBe(false);
      expect(result.error).toContain("must contain at least one letter and one number");
    });

    it("rejects passwords shorter than 8 characters immediately", async () => {
      const formData = new FormData();
      formData.set("username", "newuser");
      formData.set("email", "newuser@example.com");
      formData.set("password", "Pass1");
      formData.set("confirmPassword", "Pass1");
      const result = await registerUser(formData);
      expect(result.success).toBe(false);
      expect(result.error).toContain("at least 8 characters long");
    });
  });
});
