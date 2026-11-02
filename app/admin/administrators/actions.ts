"use server";

import { requireSuperAdmin } from "@/lib/auth";
import {
  getUserByEmail,
  createUser,
  getUserById,
  updateUser,
  deleteUser,
  countActiveSuperAdmins,
} from "@/lib/db/queries/users";
import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";

export interface AdminActionResult {
  success: boolean;
  error?: string;
  admin?: {
    id: string;
    username: string;
    email: string;
  };
}

/**
 * Direct Provisioning Server Action:
 * Allows a Super Admin to directly create another administrator account.
 */
export async function createAdministratorAction(
  formData: FormData
): Promise<AdminActionResult> {
  const currentSuperAdmin = await requireSuperAdmin();

  const username = formData.get("username")?.toString().trim();
  const email = formData.get("email")?.toString().trim().toLowerCase();
  const password = formData.get("password")?.toString();
  const phoneNumber = formData.get("phoneNumber")?.toString().trim() || null;
  const adminRole = (formData.get("adminRole")?.toString() || "admin") as
    | "super_admin"
    | "admin";
  const permissionsRaw = formData.get("adminPermissions")?.toString();
  const mustChangePassword = false;

  // 1. Validation
  if (!username || username.length < 2) {
    return { success: false, error: "Please provide a valid administrator name." };
  }

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { success: false, error: "Please enter a valid email address." };
  }

  if (!password || password.length < 8) {
    return {
      success: false,
      error: "Initial password must be at least 8 characters long.",
    };
  }

  // 2. Email uniqueness check
  const existingUser = await getUserByEmail(email);
  if (existingUser) {
    return {
      success: false,
      error: "An account with this email address already exists.",
    };
  }

  // 3. Permissions parsing
  let adminPermissions: string[] = [];
  if (adminRole === "super_admin") {
    // Super Admins hold all privileges
    adminPermissions = [
      "manage_users",
      "manage_subscriptions",
      "manage_plans",
      "manage_waba",
      "manage_tickets",
      "view_telemetry",
      "view_audit_logs",
      "manage_settings",
    ];
  } else if (permissionsRaw) {
    try {
      const parsed = JSON.parse(permissionsRaw);
      if (Array.isArray(parsed)) {
        adminPermissions = parsed.map(String);
      }
    } catch {
      adminPermissions = [];
    }
  }

  try {
    // 4. Hash initial password
    const hashedPassword = await bcrypt.hash(password, 10);

    // 5. Persist administrator record
    const newAdmin = await createUser({
      username,
      email,
      phoneNumber,
      password: hashedPassword,
      role: "admin",
      status: "active",
      adminRole,
      adminPermissions,
      mustChangePassword,
      createdByAdminId: currentSuperAdmin.id,
    });

    revalidatePath("/admin/administrators");
    return {
      success: true,
      admin: {
        id: newAdmin.id,
        username: newAdmin.username,
        email: newAdmin.email,
      },
    };
  } catch (err: any) {
    console.error("[createAdministratorAction] Failed to create admin:", err);
    return {
      success: false,
      error: err?.message || "Failed to create administrator account.",
    };
  }
}

/**
 * Updates an administrator's name, role, permissions, or status.
 */
export async function updateAdministratorAction(
  formData: FormData
): Promise<AdminActionResult> {
  const currentSuperAdmin = await requireSuperAdmin();

  const id = formData.get("id")?.toString();
  const username = formData.get("username")?.toString().trim();
  const phoneNumber = formData.get("phoneNumber")?.toString().trim() || null;
  const adminRole = (formData.get("adminRole")?.toString() || "admin") as
    | "super_admin"
    | "admin";
  const permissionsRaw = formData.get("adminPermissions")?.toString();
  const status = (formData.get("status")?.toString() || "active") as
    | "active"
    | "inactive";

  if (!id) {
    return { success: false, error: "Administrator ID is required." };
  }

  const targetAdmin = await getUserById(id);
  if (!targetAdmin || targetAdmin.role !== "admin") {
    return { success: false, error: "Administrator not found." };
  }

  // Prevent self-demotion or deactivating oneself
  if (targetAdmin.id === currentSuperAdmin.id) {
    if (adminRole !== "super_admin") {
      return {
        success: false,
        error: "You cannot remove your own Super Admin role.",
      };
    }
    if (status !== "active") {
      return {
        success: false,
        error: "You cannot deactivate your own account.",
      };
    }
  }

  // Prevent demoting or deactivating the last active Super Admin
  if (
    targetAdmin.adminRole === "super_admin" &&
    (adminRole !== "super_admin" || status !== "active")
  ) {
    const activeCount = await countActiveSuperAdmins();
    if (activeCount <= 1) {
      return {
        success: false,
        error: "Cannot demote or deactivate the platform's only active Super Admin.",
      };
    }
  }

  let adminPermissions: string[] = [];
  if (adminRole === "super_admin") {
    adminPermissions = [
      "manage_users",
      "manage_subscriptions",
      "manage_plans",
      "manage_waba",
      "manage_tickets",
      "view_telemetry",
      "view_audit_logs",
      "manage_settings",
    ];
  } else if (permissionsRaw) {
    try {
      const parsed = JSON.parse(permissionsRaw);
      if (Array.isArray(parsed)) {
        adminPermissions = parsed.map(String);
      }
    } catch {
      adminPermissions = [];
    }
  }

  try {
    await updateUser(id, {
      username: username || targetAdmin.username,
      phoneNumber,
      adminRole,
      adminPermissions,
      status,
    });

    revalidatePath("/admin/administrators");
    return { success: true };
  } catch (err: any) {
    console.error("[updateAdministratorAction] Error updating admin:", err);
    return {
      success: false,
      error: err?.message || "Failed to update administrator.",
    };
  }
}

/**
 * Resets an administrator's password.
 */
export async function resetAdministratorPasswordAction(
  formData: FormData
): Promise<AdminActionResult> {
  await requireSuperAdmin();

  const id = formData.get("id")?.toString();
  const password = formData.get("password")?.toString();
  const mustChangePassword = false;

  if (!id) {
    return { success: false, error: "Administrator ID is required." };
  }

  if (!password || password.length < 8) {
    return {
      success: false,
      error: "Password must be at least 8 characters long.",
    };
  }

  try {
    const hashedPassword = await bcrypt.hash(password, 10);
    await updateUser(id, {
      password: hashedPassword,
      mustChangePassword,
    });

    revalidatePath("/admin/administrators");
    return { success: true };
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || "Failed to reset password.",
    };
  }
}

/**
 * Deletes an administrator account permanently with safety invariant checks.
 */
export async function deleteAdministratorAction(
  adminId: string
): Promise<AdminActionResult> {
  const currentSuperAdmin = await requireSuperAdmin();

  if (!adminId) {
    return { success: false, error: "Administrator ID is required." };
  }

  if (adminId === currentSuperAdmin.id) {
    return {
      success: false,
      error: "You cannot delete your own administrator account.",
    };
  }

  const targetAdmin = await getUserById(adminId);
  if (!targetAdmin || targetAdmin.role !== "admin") {
    return { success: false, error: "Administrator account not found." };
  }

  if (targetAdmin.adminRole === "super_admin") {
    const activeSuperAdmins = await countActiveSuperAdmins();
    if (activeSuperAdmins <= 1) {
      return {
        success: false,
        error: "Cannot delete the only remaining active Super Admin.",
      };
    }
  }

  try {
    await deleteUser(adminId);
    revalidatePath("/admin/administrators");
    return { success: true };
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || "Failed to delete administrator.",
    };
  }
}
