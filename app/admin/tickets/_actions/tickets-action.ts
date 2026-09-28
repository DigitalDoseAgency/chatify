"use server";

import { requireAdmin } from "@/lib/auth";
import {
  getAdminTickets,
  getAdminTicketDetail,
  adminUpdateTicket,
  addTicketMessage,
  type AdminTicketsResult,
  type AdminTicketDetails,
  type AdminTicketMessageDetails,
} from "@/lib/db/queries/tickets";
import { type Ticket, type TicketMessage } from "@/lib/db/schema/tickets";
import { type TicketStatus, type TicketPriority } from "@/lib/db/schema/enums";
import { type TicketsQueryInput } from "@/lib/validations/tickets";
import { ok, err, type Result } from "@/lib/result";

export interface ActionError {
  message: string;
  code?: string;
}

/**
 * Server Action: Fetch paginated tickets with user details for Super Admin
 */
export async function getAdminTicketsAction(
  options: Partial<TicketsQueryInput> & { assignedFilter?: string } = {}
): Promise<Result<AdminTicketsResult, ActionError>> {
  try {
    await requireAdmin();
    const result = await getAdminTickets(options);
    return ok(result);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to load tickets";
    return err({ message });
  }
}

/**
 * Server Action: Fetch single ticket detail with message conversation thread
 */
export async function getAdminTicketDetailAction(
  ticketId: string
): Promise<Result<{ ticket: AdminTicketDetails; messages: AdminTicketMessageDetails[] }, ActionError>> {
  try {
    await requireAdmin();
    const detail = await getAdminTicketDetail(ticketId);
    if (!detail.ticket) {
      return err({ message: "Ticket not found", code: "NOT_FOUND" });
    }
    return ok({
      ticket: detail.ticket,
      messages: detail.messages,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to load ticket details";
    return err({ message });
  }
}

/**
 * Server Action: Update ticket status, priority, assignment, or resolution notes
 */
export async function updateTicketStatusAction(
  ticketId: string,
  updates: {
    status?: TicketStatus;
    priority?: TicketPriority;
    assignedTo?: string | null;
    resolutionNotes?: string;
  }
): Promise<Result<Ticket, ActionError>> {
  try {
    const admin = await requireAdmin();
    if (admin.role !== "admin") {
      return err({
        message: "Forbidden: Only administrators can update support tickets.",
        code: "FORBIDDEN",
      });
    }

    const updated = await adminUpdateTicket(ticketId, updates);
    if (!updated) {
      return err({ message: "Ticket not found or update failed", code: "NOT_FOUND" });
    }
    return ok(updated);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to update ticket";
    return err({ message });
  }
}

/**
 * Server Action: Post reply message or internal note to ticket thread
 */
export async function sendTicketMessageAction(
  ticketId: string,
  message: string,
  isInternalNote: boolean = false,
  attachments: string[] = []
): Promise<Result<TicketMessage, ActionError>> {
  try {
    const admin = await requireAdmin();

    if (admin.role !== "admin") {
      return err({
        message: "Forbidden: Only administrators can post replies or internal notes on support tickets.",
        code: "FORBIDDEN",
      });
    }

    if (isInternalNote && admin.role !== "admin") {
      return err({
        message: "Forbidden: Internal notes are strictly for administrators only.",
        code: "FORBIDDEN",
      });
    }

    if (!message || !message.trim()) {
      return err({ message: "Message content cannot be empty", code: "VALIDATION_ERROR" });
    }

    const newMessage = await addTicketMessage({
      ticketId,
      senderId: admin.id,
      senderRole: "admin",
      message: message.trim(),
      attachments,
      isInternalNote: Boolean(isInternalNote),
    });

    return ok(newMessage);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to post message";
    return err({ message });
  }
}
