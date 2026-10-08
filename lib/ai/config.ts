/**
 * AI Provider Configuration
 */
export type AiProviderType = "openrouter";

/**
 * Standard configuration shape for the AI subsystem
 */
export interface AiConfig {
  provider: AiProviderType;
  apiKey: string;
  model: string;
  baseURL: string;
  maxTokens: number;
  temperature: number;
  systemPrompt: string;
}

export const DEFAULT_AI_SYSTEM_PROMPT =
  "You are a helpful, polite customer support assistant for this business on WhatsApp. " +
  "Provide clear, concise, and friendly responses formatted nicely for mobile WhatsApp reading " +
  "(use bullet points or emojis where appropriate, avoid overly long paragraphs). " +
  "If you do not know the answer to a specific business inquiry (e.g. specific order status or internal business records), " +
  "kindly inform the customer that a human agent will assist them shortly.";

/**
 * Loads the active AI configuration from environment variables (.env.local).
 */
export function getAiConfig(): AiConfig {
  const apiKey = (process.env.OPENROUTER_API_KEY || "").trim();
  const model = (
    process.env.OPENROUTER_MODEL ||
    process.env.MODEL ||
    process.env.AI_MODEL ||
    "openai/gpt-4o-mini"
  ).trim();
  const baseURL = (
    process.env.OPENROUTER_BASE_URL || "https://openrouter.ai/api/v1"
  ).trim();
  const maxTokens = Number(process.env.AI_MAX_TOKENS) || 450;
  const temperature = Number(process.env.AI_TEMPERATURE) || 0.7;

  return {
    provider: "openrouter",
    apiKey,
    model,
    baseURL,
    maxTokens,
    temperature,
    systemPrompt: DEFAULT_AI_SYSTEM_PROMPT,
  };
}
