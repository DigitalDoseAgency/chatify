import { eq, and, desc, asc, inArray, or, count, ilike } from "drizzle-orm";
import { db } from "../index";
import { contacts, type Contact, type NewContact } from "../schema";
import { type ContactsQueryInput } from "@/lib/validations/contacts";

/**
 * Fetch all contacts for a specific user (Used by Campaigns and exports)
 */
export async function getContactsByUserId(userId: string): Promise<Contact[]> {
  return db
    .select()
    .from(contacts)
    .where(eq(contacts.userId, userId))
    .orderBy(desc(contacts.createdAt));
}

/**
 * Paginated contacts query with search, category filtering, and sorting
 */
export interface PaginatedContactsResult {
  contacts: Contact[];
  pagination: {
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
  };
  metrics: {
    totalCount: number;
    activeCount: number;
  };
}

export async function getContactsPaginated(
  userId: string,
  options: Partial<ContactsQueryInput> = {}
): Promise<PaginatedContactsResult> {
  const page = Math.max(1, options.page || 1);
  const pageSize = Math.min(100, Math.max(1, options.pageSize || 20));
  const offset = (page - 1) * pageSize;

  // Base tenant isolation filter
  const conditions = [
    eq(contacts.userId, userId),
  ];

  // 1. Search Query across Name, Phone, Company, Location
  if (options.search && options.search.trim()) {
    const q = `%${options.search.trim()}%`;
    const cleanDigits = options.search.replace(/\D/g, "");

    const searchConditions = [
      ilike(contacts.name, q),
      ilike(contacts.company, q),
      ilike(contacts.location, q),
      ilike(contacts.phoneNumber, q),
    ];

    if (cleanDigits) {
      searchConditions.push(ilike(contacts.phoneNumber, `%${cleanDigits}%`));
    }

    conditions.push(or(...searchConditions)!);
  }

  // 2. Category Filter
  if (options.category && options.category !== "all") {
    conditions.push(eq(contacts.category, options.category));
  }

  // 3. Gender Filter
  if (options.gender && options.gender !== "all") {
    conditions.push(eq(contacts.gender, options.gender as any));
  }

  const whereClause = and(...conditions);

  // Sorting
  const sortDirection = options.sortOrder === "asc" ? asc : desc;
  let orderByClause = sortDirection(contacts.createdAt);

  if (options.sortField === "name") {
    orderByClause = sortDirection(contacts.name);
  } else if (options.sortField === "phoneNumber") {
    orderByClause = sortDirection(contacts.phoneNumber);
  }

  // Execute Count & Data queries in parallel
  const [totalRes, activeRes, rows] = await Promise.all([
    // Total matching current filters
    db
      .select({ count: count() })
      .from(contacts)
      .where(whereClause),

    // Total contacts for tenant overview metric
    db
      .select({ count: count() })
      .from(contacts)
      .where(eq(contacts.userId, userId)),

    // Paginated rows
    db
      .select()
      .from(contacts)
      .where(whereClause)
      .orderBy(orderByClause)
      .limit(pageSize)
      .offset(offset),
  ]);

  const total = Number(totalRes[0]?.count || 0);
  const activeCount = Number(activeRes[0]?.count || 0);
  const totalPages = Math.ceil(total / pageSize) || 1;

  return {
    contacts: rows,
    pagination: {
      total,
      page,
      pageSize,
      totalPages,
    },
    metrics: {
      totalCount: activeCount,
      activeCount,
    },
  };
}

/**
 * Fetch a single contact by ID strictly scoped to the tenant
 */
export async function getContactById(
  userId: string,
  id: string
): Promise<Contact | undefined> {
  const [contact] = await db
    .select()
    .from(contacts)
    .where(and(eq(contacts.id, id), eq(contacts.userId, userId)))
    .limit(1);
  return contact;
}

/**
 * Fetch a contact by User ID and Phone Number
 */
export async function getContactByUserAndPhone(
  userId: string,
  phoneNumber: string
): Promise<Contact | undefined> {
  const cleanPhone = phoneNumber.replace(/\D/g, "");
  const significantDigits = cleanPhone.length >= 10 ? cleanPhone.slice(-10) : cleanPhone;
  const [contact] = await db
    .select()
    .from(contacts)
    .where(
      and(
        eq(contacts.userId, userId),
        or(
          eq(contacts.phoneNumber, phoneNumber),
          cleanPhone ? ilike(contacts.phoneNumber, `%${cleanPhone}%`) : undefined,
          significantDigits ? ilike(contacts.phoneNumber, `%${significantDigits}%`) : undefined
        )
      )
    )
    .limit(1);
  return contact;
}

/**
 * Create a new contact
 */
export async function createContact(data: NewContact): Promise<Contact> {
  const [newContact] = await db
    .insert(contacts)
    .values({
      ...data,
      name: data.name || null,
    })
    .returning();

  return newContact;
}

/**
 * Update an existing contact strictly scoped to the tenant
 */
export async function updateContact(
  userId: string,
  id: string,
  data: Partial<Omit<NewContact, "id" | "userId" | "createdAt">>
): Promise<Contact | undefined> {
  const updatePayload: Record<string, unknown> = {
    ...data,
    updatedAt: new Date(),
  };

  const [updated] = await db
    .update(contacts)
    .set(updatePayload)
    .where(and(eq(contacts.id, id), eq(contacts.userId, userId)))
    .returning();

  return updated;
}

/**
 * Deletion of a contact strictly scoped to the tenant
 */
export async function deleteContact(
  userId: string,
  id: string
): Promise<boolean> {
  const deleted = await db
    .delete(contacts)
    .where(and(eq(contacts.id, id), eq(contacts.userId, userId)))
    .returning();
  return deleted.length > 0;
}

/**
 * Bulk delete contacts strictly scoped to the tenant
 */
export async function deleteContactsBulk(
  userId: string,
  ids: string[]
): Promise<number> {
  if (!ids.length) return 0;

  const deleted = await db
    .delete(contacts)
    .where(and(eq(contacts.userId, userId), inArray(contacts.id, ids)))
    .returning();
  return deleted.length;
}

/**
 * Bulk update contacts (Category) strictly scoped to tenant
 */
export async function bulkUpdateContacts(
  userId: string,
  ids: string[],
  data: {
    category?: string;
  }
): Promise<number> {
  if (!ids.length) return 0;

  const updateFields: Record<string, unknown> = {
    updatedAt: new Date(),
  };

  if (data.category !== undefined) {
    updateFields.category = data.category;
  }

  const updated = await db
    .update(contacts)
    .set(updateFields)
    .where(and(eq(contacts.userId, userId), inArray(contacts.id, ids)))
    .returning();

  return updated.length;
}

/**
 * Optimized batch upsert for CSV import
 */
export async function bulkUpsertContacts(
  userId: string,
  contactList: Array<{
    name?: string | null;
    phoneNumber: string;
    category?: string | null;
    company?: string | null;
    location?: string | null;
    age?: number | null;
    gender?: "male" | "female" | "other" | null;
  }>
): Promise<{ added: number; updated: number }> {
  if (!contactList.length) return { added: 0, updated: 0 };
  let added = 0;
  let updated = 0;

  const CHUNK_SIZE = 50;
  for (let i = 0; i < contactList.length; i += CHUNK_SIZE) {
    const chunk = contactList.slice(i, i + CHUNK_SIZE);

    for (const item of chunk) {
      const cleanDigits = item.phoneNumber.replace(/\D/g, "");
      if (!cleanDigits) continue;

      const existing = await getContactByUserAndPhone(userId, cleanDigits);
      if (existing) {
        await updateContact(userId, existing.id, {
          name: item.name !== undefined ? item.name : existing.name,
          category: item.category !== undefined ? item.category : existing.category,
          company: item.company !== undefined ? item.company : existing.company,
          location: item.location !== undefined ? item.location : existing.location,
          age: item.age !== undefined ? item.age : existing.age,
          gender: item.gender !== undefined ? item.gender : existing.gender,
        });
        updated++;
      } else {
        await createContact({
          userId,
          phoneNumber: item.phoneNumber,
          name: item.name || null,
          category: item.category || null,
          company: item.company || null,
          location: item.location || null,
          age: item.age || null,
          gender: item.gender || null,
        });
        added++;
      }
    }
  }

  return { added, updated };
}

export interface TargetAudienceCriteria {
  category?: string[] | null;
  gender?: "all" | "male" | "female" | "other" | string | null;
  ageRange?: string | null;
  customPhoneNumbers?: string[] | null;
}

/**
 * Fetch contacts matching campaign target audience criteria (Backward compatible)
 */
export async function getTargetAudienceContacts(
  userId: string,
  criteria: TargetAudienceCriteria = {}
): Promise<Contact[]> {
  const allContacts = await db
    .select()
    .from(contacts)
    .where(eq(contacts.userId, userId))
    .orderBy(desc(contacts.createdAt));

  const matched = allContacts.filter((c) => {
    if (!c.phoneNumber || !c.phoneNumber.trim()) return false;

    // Check if directly matched by custom phone numbers
    if (criteria.customPhoneNumbers && criteria.customPhoneNumbers.length > 0) {
      const cleanContactPhone = c.phoneNumber.replace(/\D/g, "");
      const isCustomMatch = criteria.customPhoneNumbers.some((num) => {
        const cleanNum = num.replace(/\D/g, "");
        return cleanContactPhone.endsWith(cleanNum) || cleanNum.endsWith(cleanContactPhone);
      });
      if (isCustomMatch) return true;
    }

    if (criteria.category && Array.isArray(criteria.category) && criteria.category.length > 0) {
      if (!c.category || !criteria.category.includes(c.category)) {
        return false;
      }
    }

    if (criteria.gender && criteria.gender !== "all") {
      if (c.gender !== criteria.gender) {
        return false;
      }
    }

    if (criteria.ageRange && criteria.ageRange !== "all") {
      if (c.age === null || c.age === undefined) {
        return false;
      }
      if (criteria.ageRange.includes("-")) {
        const [minStr, maxStr] = criteria.ageRange.split("-");
        const min = parseInt(minStr, 10);
        const max = parseInt(maxStr, 10);
        if (!isNaN(min) && c.age < min) return false;
        if (!isNaN(max) && c.age > max) return false;
      } else if (criteria.ageRange.endsWith("+")) {
        const min = parseInt(criteria.ageRange.replace("+", ""), 10);
        if (!isNaN(min) && c.age < min) return false;
      }
    }

    return true;
  });

  // Also include any custom phone numbers that weren't in existing database contacts
  if (criteria.customPhoneNumbers && criteria.customPhoneNumbers.length > 0) {
    const existingPhones = new Set(matched.map((c) => c.phoneNumber.replace(/\D/g, "")));
    for (const num of criteria.customPhoneNumbers) {
      const clean = num.replace(/\D/g, "");
      if (clean && !existingPhones.has(clean)) {
        existingPhones.add(clean);
        matched.push({
          id: `custom_${clean}`,
          userId,
          phoneNumber: num.trim().startsWith("+") ? num.trim() : `+${num.trim()}`,
          name: "Direct Contact",
          category: "Direct",
          company: null,
          location: null,
          age: null,
          gender: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        } as Contact);
      }
    }
  }

  return matched;
}
