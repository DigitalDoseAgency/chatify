"use server";

import { requireAdmin } from "@/lib/auth";
import { updateUser } from "@/lib/db/queries/users";
import { setSessionCookie } from "@/lib/session";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";

export interface ChangePasswordResult {
  success: boolean;
  error?: string;
}

export async function changeInitialPasswordAction(
  formData: FormData
): Promise<ChangePasswordResult> {
  // Allow admin who currently has mustChangePassword === true to call this action
  const currentAdmin = await requireAdmin({ allowPendingPasswordChange: true });

  const password = formData.get("password")?.toString();
  const confirmPassword = formData.get("confirmPassword")?.toString();

  if (!password || password.length < 8) {
    return {
      success: false,
      error: "New password must be at least 8 characters long.",
    };
  }

  if (password !== confirmPassword) {
    return {
      success: false,
      error: "Passwords do not match.",
    };
  }

  try {
    const hashedPassword = await bcrypt.hash(password, 10);

    // 1. Update database
    await updateUser(currentAdmin.id, {
      password: hashedPassword,
      mustChangePassword: false,
    });

    // 2. Re-sign session cookie without mustChangePassword flag
    await setSessionCookie({
      ...currentAdmin,
      mustChangePassword: false,
    });

    revalidatePath("/admin");
    return { success: true };
  } catch (err: any) {
    console.error("[changeInitialPasswordAction] Failed to update password:", err);
    return {
      success: false,
      error: err?.message || "Failed to update password.",
    };
  }
}
