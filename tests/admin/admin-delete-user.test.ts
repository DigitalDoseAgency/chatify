import { describe, it, expect, beforeEach, afterEach, spyOn } from "bun:test";
import { NextRequest } from "next/server";
import * as auth from "@/lib/auth";
import * as userQueries from "@/lib/db/queries/users";
import { DELETE } from "@/app/api/admin/users/[id]/route";

describe("Admin User Management - Delete User with Cascade", () => {
  let currentUserSpy: any;
  let getUserByIdSpy: any;
  let deleteWithCascadeSpy: any;

  beforeEach(() => {
    currentUserSpy = spyOn(auth, "getCurrentUser").mockResolvedValue({
      id: "admin-user-1",
      username: "superadmin",
      email: "admin@example.com",
      role: "admin",
    } as any);

    getUserByIdSpy = spyOn(userQueries, "getUserById").mockImplementation(async (id: string) => {
      if (id === "target-user-123") {
        return {
          id: "target-user-123",
          username: "target_business",
          email: "target@example.com",
          role: "business",
          status: "active",
          createdAt: new Date(),
          updatedAt: new Date(),
        } as any;
      }
      if (id === "admin-user-1") {
        return {
          id: "admin-user-1",
          username: "superadmin",
          email: "admin@example.com",
          role: "admin",
          status: "active",
          createdAt: new Date(),
          updatedAt: new Date(),
        } as any;
      }
      return undefined;
    });

    deleteWithCascadeSpy = spyOn(userQueries, "deleteUserWithCascade").mockResolvedValue(true);
  });

  afterEach(() => {
    currentUserSpy?.mockRestore?.();
    getUserByIdSpy?.mockRestore?.();
    deleteWithCascadeSpy?.mockRestore?.();
  });

  it("rejects unauthenticated requests with 403", async () => {
    currentUserSpy.mockResolvedValue(null);

    const req = new NextRequest("http://localhost:3000/api/admin/users/target-user-123", {
      method: "DELETE",
    });

    const res = await DELETE(req, { params: Promise.resolve({ id: "target-user-123" }) });
    const json = await res.json();

    expect(res.status).toBe(403);
    expect(json.success).toBe(false);
    expect(json.error).toContain("Admin privileges required");
  });

  it("rejects non-admin users with 403", async () => {
    currentUserSpy.mockResolvedValue({
      id: "business-user-1",
      username: "regular_biz",
      email: "biz@example.com",
      role: "business",
    } as any);

    const req = new NextRequest("http://localhost:3000/api/admin/users/target-user-123", {
      method: "DELETE",
    });

    const res = await DELETE(req, { params: Promise.resolve({ id: "target-user-123" }) });
    const json = await res.json();

    expect(res.status).toBe(403);
    expect(json.success).toBe(false);
    expect(json.error).toContain("Admin privileges required");
  });

  it("prevents admin from deleting their own account with 400", async () => {
    const req = new NextRequest("http://localhost:3000/api/admin/users/admin-user-1", {
      method: "DELETE",
    });

    const res = await DELETE(req, { params: Promise.resolve({ id: "admin-user-1" }) });
    const json = await res.json();

    expect(res.status).toBe(400);
    expect(json.success).toBe(false);
    expect(json.error).toContain("cannot delete your own");
    expect(deleteWithCascadeSpy).not.toHaveBeenCalled();
  });

  it("returns 404 when target user is not found", async () => {
    const req = new NextRequest("http://localhost:3000/api/admin/users/non-existent-user", {
      method: "DELETE",
    });

    const res = await DELETE(req, { params: Promise.resolve({ id: "non-existent-user" }) });
    const json = await res.json();

    expect(res.status).toBe(404);
    expect(json.success).toBe(false);
    expect(json.error).toContain("User not found");
    expect(deleteWithCascadeSpy).not.toHaveBeenCalled();
  });

  it("successfully deletes the user with cascade and returns 200", async () => {
    const req = new NextRequest("http://localhost:3000/api/admin/users/target-user-123", {
      method: "DELETE",
    });

    const res = await DELETE(req, { params: Promise.resolve({ id: "target-user-123" }) });
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.message).toContain("deleted successfully");
    expect(deleteWithCascadeSpy).toHaveBeenCalledWith("target-user-123");
  });
});

describe("deleteUserWithCascade database function", () => {
  it("executes all cascading deletes in dependency order within a transaction", async () => {
    const { db } = await import("@/lib/db");
    const { deleteUserWithCascade } = await import("@/lib/db/queries/users");

    const executedSqlQueries: any[] = [];
    let deleteUserCalled = false;

    const mockTx = {
      execute: async (query: any) => {
        executedSqlQueries.push(query);
        return [];
      },
      delete: () => ({
        where: () => ({
          returning: async () => {
            deleteUserCalled = true;
            return [{ id: "user-to-purge-456" }];
          },
        }),
      }),
    };

    const txSpy = spyOn(db, "transaction").mockImplementation(async (cb: any) => {
      return await cb(mockTx);
    });

    const result = await deleteUserWithCascade("user-to-purge-456");

    expect(result).toBe(true);
    expect(txSpy).toHaveBeenCalled();
    expect(executedSqlQueries.length).toBe(21);
    expect(deleteUserCalled).toBe(true);

    txSpy.mockRestore();
  });
});
