"use server";

import { requireBusiness } from "@/lib/auth";
import { createAgent, deleteAgent, updateAgent, getAgentByEmail } from "@/lib/db/queries/agents";
import { revalidatePath } from "next/cache";
import { assertCanInviteAgent } from "@/lib/billing/entitlements";
import bcrypt from "bcryptjs";

export interface AgentActionResult {
  success: boolean;
  error?: string;
}

export async function createAgentAction(formData: FormData): Promise<AgentActionResult> {
  const user = await requireBusiness();

  const name = formData.get("name")?.toString().trim();
  const email = formData.get("email")?.toString().trim().toLowerCase();
  const password = formData.get("password")?.toString();
  const phoneNumber = formData.get("phoneNumber")?.toString().trim();
  const permissionsRaw = formData.get("permissions")?.toString();
  const status = formData.get("status")?.toString() || "active";

  if (!name || name.length < 2) {
    return { success: false, error: "Please enter a valid agent name." };
  }

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { success: false, error: "Please enter a valid email address." };
  }

  if (!password || password.length < 6) {
    return { success: false, error: "Password must be at least 6 characters long." };
  }

  let permissions: string[] = [];
  if (permissionsRaw) {
    try {
      const parsed = JSON.parse(permissionsRaw);
      if (Array.isArray(parsed)) {
        permissions = parsed.map((p) => String(p));
      }
    } catch {
      permissions = [];
    }
  }

  // Ensure mandatory default permissions ("live_chats" & "contacts") are always granted
  const enforcedPermissions = Array.from(
    new Set([...permissions, "live_chats", "contacts"])
  );

  try {
    // Assert billing seat quota before creating team member
    await assertCanInviteAgent(user.id);

    const hashedPassword = await bcrypt.hash(password, 10);

    await createAgent({
      userId: user.id,
      name,
      email,
      password: hashedPassword,
      phoneNumber: phoneNumber || null,
      permissions: enforcedPermissions,
      status: status === "inactive" ? "inactive" : "active",
    });

    revalidatePath("/agents");
    revalidatePath("/manage");
    return { success: true };
  } catch (err: unknown) {
    console.error("Failed to create agent:", err);
    return {
      success: false,
      error: "An error occurred while creating the agent. Check if the email is already in use.",
    };
  }
}

export async function deleteAgentAction(agentId: string): Promise<AgentActionResult> {
  const user = await requireBusiness();

  try {
    const success = await deleteAgent(agentId, user.id);
    if (!success) {
      return { success: false, error: "Agent not found or unauthorized." };
    }
    revalidatePath("/agents");
    revalidatePath("/manage");
    return { success: true };
  } catch (err) {
    console.error("Failed to delete agent:", err);
    return { success: false, error: "Failed to delete agent." };
  }
}

export async function updateAgentAction(formData: FormData): Promise<AgentActionResult> {
  const user = await requireBusiness();

  const agentId = formData.get("agentId")?.toString().trim();
  const name = formData.get("name")?.toString().trim();
  const email = formData.get("email")?.toString().trim().toLowerCase();
  const password = formData.get("password")?.toString();
  const phoneNumber = formData.get("phoneNumber")?.toString().trim();
  const permissionsRaw = formData.get("permissions")?.toString();
  const status = formData.get("status")?.toString() || "active";

  if (!agentId) {
    return { success: false, error: "Missing agent ID." };
  }

  if (!name || name.length < 2) {
    return { success: false, error: "Please enter a valid agent name." };
  }

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { success: false, error: "Please enter a valid email address." };
  }

  // Check email uniqueness if email is modified
  const existingWithEmail = await getAgentByEmail(email);
  if (existingWithEmail && existingWithEmail.id !== agentId) {
    return { success: false, error: "This email address is already used by another agent." };
  }

  let permissions: string[] = [];
  if (permissionsRaw) {
    try {
      const parsed = JSON.parse(permissionsRaw);
      if (Array.isArray(parsed)) {
        permissions = parsed.map((p) => String(p));
      }
    } catch {
      permissions = [];
    }
  }

  // Ensure mandatory default permissions ("live_chats" & "contacts") are always granted
  const enforcedPermissions = Array.from(
    new Set([...permissions, "live_chats", "contacts"])
  );

  try {
    const updateData: Parameters<typeof updateAgent>[2] = {
      name,
      email,
      phoneNumber: phoneNumber || null,
      permissions: enforcedPermissions,
      status: status === "inactive" ? "inactive" : "active",
    };

    // If a new password was provided, validate and hash it
    if (password && password.trim().length > 0) {
      if (password.length < 6) {
        return { success: false, error: "New password must be at least 6 characters long." };
      }
      updateData.password = await bcrypt.hash(password, 10);
    }

    const updated = await updateAgent(agentId, user.id, updateData);
    if (!updated) {
      return { success: false, error: "Agent not found or unauthorized." };
    }

    revalidatePath("/agents");
    revalidatePath("/manage");
    return { success: true };
  } catch (err: unknown) {
    console.error("Failed to update agent:", err);
    return {
      success: false,
      error: "An error occurred while updating the agent.",
    };
  }
}

