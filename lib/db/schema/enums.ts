import { pgEnum } from "drizzle-orm/pg-core";

/**
 * User roles across the WhatsApp portal
 */
export const userRoleEnum = pgEnum("user_role", ["admin", "business", "user"]);

/**
 * User account status
 */
export const userStatusEnum = pgEnum("user_status", ["active", "inactive"]);

/**
 * Contact gender enum
 */
export const genderEnum = pgEnum("gender", ["male", "female", "other"]);

/**
 * Campaign lifecycle status enum
 */
export const campaignStatusEnum = pgEnum("campaign_status", [
  "pending",
  "active",
  "inactive",
  "failed",
  "completed",
]);

/**
 * Campaign audience target gender enum
 */
export const campaignGenderEnum = pgEnum("campaign_gender", [
  "male",
  "female",
  "other",
  "all",
]);

/**
 * Campaign message delivery status enum
 */
export const campaignMessageStatusEnum = pgEnum("campaign_message_status", [
  "pending",
  "processing",
  "retrying",
  "sent",
  "delivered",
  "read",
  "opted_out",
  "failed",
]);

export type UserRole = (typeof userRoleEnum.enumValues)[number];
export type UserStatus = (typeof userStatusEnum.enumValues)[number];
export type Gender = (typeof genderEnum.enumValues)[number];
export type CampaignStatus = (typeof campaignStatusEnum.enumValues)[number];
export type CampaignGender = (typeof campaignGenderEnum.enumValues)[number];
export type CampaignMessageStatus =
  (typeof campaignMessageStatusEnum.enumValues)[number];

/**
 * Flow status enum ('active', 'inactive')
 */
export const flowStatusEnum = pgEnum("flow_status", ["active", "inactive"]);
export type FlowStatus = (typeof flowStatusEnum.enumValues)[number];

/**
 * Flow session lifecycle status enum ('active', 'completed', 'timed_out', 'terminated')
 */
export const flowSessionStatusEnum = pgEnum("flow_session_status", [
  "active",
  "completed",
  "timed_out",
  "terminated",
]);
export type FlowSessionStatus =
  (typeof flowSessionStatusEnum.enumValues)[number];

/**
 * Conversation status enum ('open', 'closed')
 */
export const conversationStatusEnum = pgEnum("conversation_status", [
  "open",
  "closed",
]);
export type ConversationStatus =
  (typeof conversationStatusEnum.enumValues)[number];

/**
 * Conversation sent_by enum ('user', 'customer', 'bot', 'campaign')
 */
export const conversationSentByEnum = pgEnum("conversation_sent_by", [
  "user",
  "customer",
  "bot",
  "campaign",
]);
export type ConversationSentBy =
  (typeof conversationSentByEnum.enumValues)[number];

/**
 * Support ticket status enum ('open', 'in_progress', 'resolved', 'closed')
 */
export const ticketStatusEnum = pgEnum("ticket_status", [
  "open",
  "in_progress",
  "resolved",
  "closed",
]);
export type TicketStatus = (typeof ticketStatusEnum.enumValues)[number];

/**
 * Support ticket priority enum ('low', 'medium', 'high', 'urgent')
 */
export const ticketPriorityEnum = pgEnum("ticket_priority", [
  "low",
  "medium",
  "high",
  "urgent",
]);
export type TicketPriority = (typeof ticketPriorityEnum.enumValues)[number];

/**
 * Support ticket category enum
 */
export const ticketCategoryEnum = pgEnum("ticket_category", [
  "general",
  "technical",
  "billing",
  "account",
  "whatsapp_api",
  "campaign",
  "feature_request",
  "other",
]);
export type TicketCategory = (typeof ticketCategoryEnum.enumValues)[number];

