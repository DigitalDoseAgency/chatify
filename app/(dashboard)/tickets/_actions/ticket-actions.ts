"use server";

import { requireAuth } from "@/lib/auth";
import {
  createTicket,
  getUserTicketsWithCount,
  getUserTicketDetail,
  getTicketById,
  addTicketMessage,
  getTicketMetrics,
  type UserTicketSummary,
} from "@/lib/db/queries/tickets";
import { type Ticket, type TicketMessage } from "@/lib/db/schema/tickets";
import {
  createTicketSchema,
  type CreateTicketInput,
} from "@/lib/validations/tickets";
import { ok, err, type Result } from "@/lib/result";

export interface ActionError {
  message: string;
  code?: string;
}

/**
 * Server Action: Create a new support ticket for the current user
 */
export async function createTicketUserAction(
  input: CreateTicketInput
): Promise<Result<Ticket, ActionError>> {
  try {
    const user = await requireAuth();

    const parsed = createTicketSchema.safeParse(input);
    if (!parsed.success) {
      return err({
        message: "Please fill in all required ticket details correctly.",
        code: "VALIDATION_FAILED",
      });
    }

    const { subject, description, category, priority, attachments, metadata } =
      parsed.data;

    const newTicket = await createTicket({
      userId: user.id,
      subject,
      description,
      category,
      priority,
      status: "open",
      attachments: attachments || [],
      metadata: metadata || null,
    });

    return ok(newTicket);
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to create support ticket";
    return err({ message });
  }
}

/**
 * Server Action: Fetch all tickets belonging to the current user
 */
export async function getUserTicketsAction(): Promise<
  Result<
    {
      tickets: UserTicketSummary[];
      metrics: {
        total: number;
        open: number;
        inProgress: number;
        resolved: number;
        closed: number;
      };
    },
    ActionError
  >
> {
  try {
    const user = await requireAuth();

    const [userTickets, metrics] = await Promise.all([
      getUserTicketsWithCount(user.id),
      getTicketMetrics(user.id),
    ]);

    return ok({
      tickets: userTickets,
      metrics,
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to load support tickets";
    return err({ message });
  }
}

/**
 * Server Action: Fetch a user's single ticket and its message history
 */
export async function getUserTicketDetailAction(
  ticketId: string
): Promise<
  Result<
    {
      ticket: Ticket;
      messages: Array<TicketMessage & { senderName: string }>;
    },
    ActionError
  >
> {
  try {
    const user = await requireAuth();
    const detail = await getUserTicketDetail(ticketId, user.id);

    if (!detail.ticket) {
      return err({ message: "Ticket not found", code: "NOT_FOUND" });
    }

    return ok({
      ticket: detail.ticket,
      messages: detail.messages,
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to fetch ticket details";
    return err({ message });
  }
}

/**
 * Server Action: Send a user reply to a ticket thread
 */
export async function replyToTicketUserAction(
  ticketId: string,
  message: string,
  attachments: string[] = []
): Promise<Result<TicketMessage, ActionError>> {
  try {
    const user = await requireAuth();

    const ticket = await getTicketById(ticketId, user.id);
    if (!ticket) {
      return err({ message: "Ticket not found", code: "NOT_FOUND" });
    }

    if (!message || !message.trim()) {
      return err({ message: "Message content cannot be empty", code: "VALIDATION_FAILED" });
    }

    const newMessage = await addTicketMessage({
      ticketId,
      senderId: user.id,
      senderRole: "user",
      message: message.trim(),
      attachments,
      isInternalNote: false,
    });

    return ok(newMessage);
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to send reply";
    return err({ message });
  }
}
