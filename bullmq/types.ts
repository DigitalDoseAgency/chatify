/**
 * BullMQ Campaign Queue & Worker Type Definitions
 */

export const CAMPAIGN_QUEUE_NAME = "campaign-messages";

/**
 * Payload data for individual message job in BullMQ
 */
export interface CampaignMessageJobData {
  campaignId: string;
  userId: string;
  campaignMessageId: string;
  customerPhoneNumber: string;
  recipientName?: string | null;
  category?: "MARKETING" | "UTILITY" | "AUTHENTICATION" | string;
  optimizationSpec?: {
    bidStrategy?: "LOWEST_COST_WITH_BID_CAP";
    bidAmount?: number;
  };
  ttlSeconds?: number;
  templateData?: {
    presetId?: string;
    headerType?: string;
    header?: string;
    headerMediaUrl?: string;
    headerMediaId?: string;
    headerFilename?: string;
    body?: string;
    footer?: string;
    buttons?: string[];
    templateName?: string;
    category?: string;
    language?: { code: string } | string;
    components?: Array<Record<string, unknown>>;
    flowId?: string | null;
    flowName?: string | null;
  } | null;
  templateVariables?: Record<string, string> | Record<string, unknown> | null;
  demographics?: Record<string, unknown> | null;
  optOutKeywords?: string[] | null;
}

/**
 * Execution result returned by worker upon job completion or failure
 */
export interface CampaignJobResult {
  success: boolean;
  campaignMessageId: string;
  customerPhoneNumber: string;
  metaMessageId?: string;
  skipped?: boolean;
  error?: string;
  isPermanentFailure?: boolean;
  isRateLimit?: boolean;
  timestamp: string;
}

/**
 * Queue Health and Telemetry Status
 */
export interface QueueHealthStats {
  queueName: string;
  isRedisConnected: boolean;
  waiting: number;
  active: number;
  completed: number;
  failed: number;
  delayed: number;
  paused: boolean;
}
