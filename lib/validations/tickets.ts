import { z } from "zod";

export const ticketCategoryValues = [
  "general",
  "technical",
  "billing",
  "account",
  "whatsapp_api",
  "campaign",
  "feature_request",
  "other",
] as const;

export const ticketPriorityValues = [
  "low",
  "medium",
  "high",
  "urgent",
] as const;

export const ticketStatusValues = [
  "open",
  "in_progress",
  "resolved",
  "closed",
] as const;

/**
 * Validation schema for creating a new support ticket
 */
export const createTicketSchema = z.object({
  subject: z
    .string()
    .trim()
    .min(3, "Subject must be at least 3 characters")
    .max(255, "Subject cannot exceed 255 characters"),
  description: z
    .string()
    .trim()
    .min(5, "Description must be at least 5 characters"),
  category: z.enum(ticketCategoryValues).default("general"),
  priority: z.enum(ticketPriorityValues).default("medium"),
  attachments: z
    .array(z.string())
    .max(2, "Maximum 2 images can be selected as attachments")
    .default([]),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export type CreateTicketInput = z.infer<typeof createTicketSchema>;

/**
 * Validation schema for updating ticket status or details
 */
export const updateTicketStatusSchema = z.object({
  status: z.enum(ticketStatusValues),
  resolutionNotes: z.string().trim().optional(),
  assignedTo: z.string().uuid("Invalid user ID").optional().nullable(),
});

export type UpdateTicketStatusInput = z.infer<typeof updateTicketStatusSchema>;

/**
 * Validation schema for adding a reply message to a ticket
 */
export const createTicketMessageSchema = z.object({
  message: z.string().trim().min(1, "Message cannot be empty"),
  attachments: z.array(z.string().url()).default([]),
  isInternalNote: z.boolean().default(false),
});

export type CreateTicketMessageInput = z.infer<typeof createTicketMessageSchema>;

/**
 * Validation schema for querying/filtering tickets
 */
export const ticketsQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(20),
  status: z.enum(ticketStatusValues).optional(),
  priority: z.enum(ticketPriorityValues).optional(),
  category: z.enum(ticketCategoryValues).optional(),
  search: z.string().trim().optional(),
  assignedTo: z.string().uuid().optional(),
});

export type TicketsQueryInput = z.infer<typeof ticketsQuerySchema>;
