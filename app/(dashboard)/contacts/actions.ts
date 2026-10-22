"use server";

import { revalidatePath } from "next/cache";
import { requireAuth, getEffectiveUserId, type SessionUser } from "@/lib/auth";
import {
  getContactsByUserId,
  getContactsPaginated,
  getContactById,
  getContactByUserAndPhone,
  createContact,
  updateContact,
  deleteContact,
  deleteContactsBulk,
  bulkUpsertContacts,
  type PaginatedContactsResult,
} from "@/lib/db/queries/contacts";
import {
  getOrCreateConversation,
  syncContactsToConversations,
} from "@/lib/db/queries/conversations";
import { type Contact } from "@/lib/db/schema";
import {
  normalizePhoneNumber,
  type ContactsQueryInput,
} from "@/lib/validations/contacts";
import { assertCanAddContacts } from "@/lib/billing/entitlements";
import {
  emitContactCreated,
  emitContactUpdated,
  emitContactDeleted,
} from "@/lib/socket/server";

async function getTenantUserForContacts(): Promise<{ user: SessionUser; tenantUserId: string }> {
  const user = await requireAuth();
  if (user.role === "agent") {
    const { getAgentById } = await import("@/lib/db/queries/agents");
    const dbAgent = await getAgentById(user.id);
    if (!dbAgent || dbAgent.status !== "active") {
      throw new Error("Unauthorized or inactive agent account.");
    }
    const perms = Array.isArray(dbAgent.permissions) ? (dbAgent.permissions as string[]) : [];
    if (!perms.includes("contacts")) {
      throw new Error("Permission denied: You do not have permission to manage contacts.");
    }
    return { user, tenantUserId: dbAgent.userId };
  }
  return { user, tenantUserId: getEffectiveUserId(user) };
}

export interface ActionResponse<T = unknown> {
  success: boolean;
  message?: string;
  error?: string;
  data?: T;
}

export interface ContactInput {
  name?: string;
  phoneNumber: string;
  category?: string;
  age?: number | string | null;
  gender?: "male" | "female" | "other" | null;
  location?: string;
  company?: string;
}

/**
 * Fetch all active contacts for the authenticated user / tenant
 */
export async function getContactsAction(): Promise<ActionResponse<Contact[]>> {
  try {
    const { tenantUserId } = await getTenantUserForContacts();
    const list = await getContactsByUserId(tenantUserId);
    return { success: true, data: list };
  } catch (err) {
    console.error("getContactsAction error:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to load contacts.",
    };
  }
}

/**
 * Fetch paginated, filtered, and searchable contacts for authenticated user / tenant
 */
export async function getContactsPaginatedAction(
  options: ContactsQueryInput
): Promise<ActionResponse<PaginatedContactsResult>> {
  try {
    const { tenantUserId } = await getTenantUserForContacts();
    const result = await getContactsPaginated(tenantUserId, options);
    return { success: true, data: result };
  } catch (err) {
    console.error("getContactsPaginatedAction error:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to load contacts.",
    };
  }
}

/**
 * Create a new contact
 */
export async function createContactAction(
  input: ContactInput
): Promise<ActionResponse<Contact>> {
  try {
    const { tenantUserId } = await getTenantUserForContacts();

    if (!input.phoneNumber || !input.phoneNumber.trim()) {
      return { success: false, error: "Phone number is required." };
    }

    const norm = normalizePhoneNumber(input.phoneNumber);
    if (!norm.isValid) {
      return {
        success: false,
        error: "Please enter a valid phone number with country code.",
      };
    }

    // Check duplicate for this tenant
    const existing = await getContactByUserAndPhone(tenantUserId, norm.digitsOnly || input.phoneNumber);
    if (existing) {
      return {
        success: false,
        error: `A contact with phone number ${norm.e164 || input.phoneNumber} already exists.`,
      };
    }

    // Enforce billing contact quota assertion
    await assertCanAddContacts(tenantUserId, 1);

    const ageNum =
      input.age !== undefined && input.age !== null && input.age !== ""
        ? parseInt(String(input.age), 10)
        : null;

    const contact = await createContact({
      userId: tenantUserId,
      name: input.name?.trim() || null,
      phoneNumber: norm.e164 || input.phoneNumber.trim(),
      category: input.category?.trim() || null,
      age: isNaN(ageNum as number) ? null : ageNum,
      gender: input.gender || null,
      location: input.location?.trim() || null,
      company: input.company?.trim() || null,
    });

    // Immediately initialize conversation thread for live-chats
    await getOrCreateConversation(tenantUserId, contact.phoneNumber, "");

    emitContactCreated(tenantUserId, contact as unknown as Record<string, unknown>);
    revalidatePath("/contacts");
    revalidatePath("/live-chats");
    revalidatePath("/agent/contacts");
    revalidatePath("/agent/chats");

    return {
      success: true,
      message: "Contact added successfully.",
      data: contact,
    };
  } catch (err) {
    console.error("createContactAction error:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to add contact.",
    };
  }
}

/**
 * Update an existing contact strictly scoped to authenticated user / tenant
 */
export async function updateContactAction(
  id: string,
  input: ContactInput
): Promise<ActionResponse<Contact>> {
  try {
    const { tenantUserId } = await getTenantUserForContacts();

    const existing = await getContactById(tenantUserId, id);
    if (!existing) {
      return { success: false, error: "Contact not found." };
    }

    const updatePayload: Record<string, unknown> = {};

    if (input.phoneNumber && input.phoneNumber.trim()) {
      const norm = normalizePhoneNumber(input.phoneNumber);
      if (!norm.isValid) {
        return {
          success: false,
          error: "Please enter a valid phone number.",
        };
      }

      if (norm.digitsOnly !== existing.phoneNumber.replace(/\D/g, "")) {
        const duplicate = await getContactByUserAndPhone(tenantUserId, norm.digitsOnly);
        if (duplicate && duplicate.id !== id) {
          return {
            success: false,
            error: `Another contact already exists with phone number ${norm.e164}.`,
          };
        }
      }

      updatePayload.phoneNumber = norm.e164 || input.phoneNumber.trim();
    }

    const ageNum =
      input.age !== undefined && input.age !== null && input.age !== ""
        ? parseInt(String(input.age), 10)
        : null;

    if (input.name !== undefined) updatePayload.name = input.name.trim() || null;
    if (input.category !== undefined) updatePayload.category = input.category.trim() || null;
    if (input.company !== undefined) updatePayload.company = input.company.trim() || null;
    if (input.location !== undefined) updatePayload.location = input.location.trim() || null;
    if (input.gender !== undefined) updatePayload.gender = input.gender;
    if (input.age !== undefined) updatePayload.age = isNaN(ageNum as number) ? null : ageNum;

    const updated = await updateContact(tenantUserId, id, updatePayload);
    if (!updated) {
      return { success: false, error: "Failed to update contact." };
    }

    emitContactUpdated(tenantUserId, updated as unknown as Record<string, unknown>);
    revalidatePath("/contacts");
    revalidatePath("/agent/contacts");

    return {
      success: true,
      message: "Contact updated successfully.",
      data: updated,
    };
  } catch (err) {
    console.error("updateContactAction error:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to update contact.",
    };
  }
}

/**
 * Delete a contact strictly scoped to authenticated user / tenant
 */
export async function deleteContactAction(
  id: string
): Promise<ActionResponse<null>> {
  try {
    const { tenantUserId } = await getTenantUserForContacts();

    const existing = await getContactById(tenantUserId, id);
    if (!existing) {
      return { success: false, error: "Contact not found." };
    }

    await deleteContact(tenantUserId, id);
    emitContactDeleted(tenantUserId, id);
    revalidatePath("/contacts");
    revalidatePath("/agent/contacts");

    return { success: true, message: "Contact deleted successfully." };
  } catch (err) {
    console.error("deleteContactAction error:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to delete contact.",
    };
  }
}

/**
 * Bulk delete contacts strictly scoped to authenticated user / tenant
 */
export async function bulkDeleteContactsAction(
  ids: string[]
): Promise<ActionResponse<{ count: number }>> {
  try {
    const { tenantUserId } = await getTenantUserForContacts();
    if (!ids || !ids.length) {
      return { success: false, error: "No contacts selected for deletion." };
    }

    const count = await deleteContactsBulk(tenantUserId, ids);
    for (const id of ids) {
      emitContactDeleted(tenantUserId, id);
    }
    revalidatePath("/contacts");
    revalidatePath("/agent/contacts");

    return {
      success: true,
      message: `${count} contact${count === 1 ? "" : "s"} deleted.`,
      data: { count },
    };
  } catch (err) {
    console.error("bulkDeleteContactsAction error:", err);
    return {
      success: false,
      error:
        err instanceof Error ? err.message : "Failed to bulk delete contacts.",
    };
  }
}

/**
 * Batch import contacts from parsed CSV records
 */
export async function importContactsCsvAction(
  records: Array<{
    name?: string | null;
    phoneNumber: string;
    category?: string | null;
    age?: number | string | null;
    gender?: "male" | "female" | "other" | null;
    location?: string | null;
    company?: string | null;
  }>
): Promise<ActionResponse<{ added: number; updated: number; total: number }>> {
  try {
    const { tenantUserId } = await getTenantUserForContacts();
    if (!records || !records.length) {
      return { success: false, error: "No contact records provided." };
    }

    const sanitizedList = records
      .map((r) => {
        const norm = normalizePhoneNumber(r.phoneNumber);
        if (!norm.isValid) return null;

        let cleanGender: "male" | "female" | "other" | null = null;
        if (r.gender) {
          const g = String(r.gender).toLowerCase().trim();
          if (g === "male" || g === "female" || g === "other") {
            cleanGender = g;
          }
        }

        const ageNum =
          r.age !== undefined && r.age !== null && r.age !== ""
            ? parseInt(String(r.age), 10)
            : null;

        return {
          phoneNumber: norm.e164 || r.phoneNumber.trim(),
          name: r.name?.trim() || null,
          category: r.category?.trim() || null,
          age: isNaN(ageNum as number) ? null : ageNum,
          gender: cleanGender,
          location: r.location?.trim() || null,
          company: r.company?.trim() || null,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    if (!sanitizedList.length) {
      return {
        success: false,
        error: "No valid contact records with phone numbers found in CSV.",
      };
    }

    // Enforce billing contact quota assertion for bulk records
    await assertCanAddContacts(tenantUserId, sanitizedList.length);

    const { added, updated } = await bulkUpsertContacts(tenantUserId, sanitizedList);
    // Ensure all contacts are immediately ready in live-chats
    await syncContactsToConversations(tenantUserId);
    revalidatePath("/contacts");
    revalidatePath("/live-chats");
    revalidatePath("/agent/contacts");
    revalidatePath("/agent/chats");

    return {
      success: true,
      message: `Import completed: ${added} added, ${updated} updated.`,
      data: { added, updated, total: sanitizedList.length },
    };
  } catch (err) {
    console.error("importContactsCsvAction error:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to import contacts.",
    };
  }
}
