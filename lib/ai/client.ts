import { getAiConfig, type AiConfig, type AiProviderType } from "./config";
import { getOpenRouterClient } from "./openrouter";

export interface AiChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface GenerateCompletionInput {
  messages: AiChatMessage[];
  model?: string;
  maxTokens?: number;
  temperature?: number;
}

export interface GenerateCompletionOutput {
  content: string;
  model: string;
  provider: AiProviderType;
  usage?: {
    promptTokens?: number;
    completionTokens?: number;
    totalTokens?: number;
  };
}

/**
 * Executes a chat completion through the OpenRouter SDK.
 */
export async function generateAiChatCompletion(
  input: GenerateCompletionInput
): Promise<GenerateCompletionOutput> {
  const config = getAiConfig();

  if (!config.apiKey || !config.apiKey.trim()) {
    throw new Error(
      "[OpenRouter Error]: OPENROUTER_API_KEY is not configured in environment variables (.env.local). " +
      "Please obtain an API key from https://openrouter.ai/keys and add OPENROUTER_API_KEY=sk-or-v1-... to .env.local."
    );
  }

  if (config.apiKey.startsWith("sk-proj-")) {
    throw new Error(
      "[OpenRouter Error]: The provided key begins with 'sk-proj-', which is an OpenAI project key. " +
      "OpenRouter requires an OpenRouter API key (format: 'sk-or-v1-...'). " +
      "Please generate a key at https://openrouter.ai/keys and set OPENROUTER_API_KEY in .env.local."
    );
  }

  const selectedModel = input.model || config.model;
  const client = getOpenRouterClient(config.apiKey);

  // Build model fallback list so temporary upstream provider 429 rate limits are automatically avoided
  const fallbackList = selectedModel.endsWith(":free")
    ? [
        selectedModel,
        "nex-agi/nex-n2.5-mini:free",
        "inclusionai/ling-3.0-flash-vl:free",
        "nex-agi/nex-n2.5-pro:free",
      ]
    : [
        selectedModel,
        "openai/gpt-4o-mini",
        "google/gemini-2.0-flash-001",
      ];
  const uniqueModels = Array.from(new Set(fallbackList)).slice(0, 3);

  let response: any;
  try {
    response = await client.chat.send({
      chatRequest: {
        models: uniqueModels,
        messages: input.messages.map((m) => ({
          role: m.role,
          content: m.content,
        })) as any,
        maxTokens: input.maxTokens ?? config.maxTokens,
        temperature: input.temperature ?? config.temperature,
      },
    });
  } catch (error: any) {
    // If upstream still returns 429 after cascade or user supplied a single unavailable model
    const status = error?.statusCode ?? error?.status;
    if (status === 429) {
      throw new Error(
        `[OpenRouter 429 Rate Limit]: The upstream provider for model '${selectedModel}' is temporarily rate-limited. ` +
        `OpenRouter automatically attempted fallbacks. Try switching MODEL in .env.local to an active model (e.g. 'nex-agi/nex-n2.5-mini:free').`
      );
    }
    throw error;
  }

  let content = "";
  const rawResponse = response as any;
  const choice = rawResponse.choices?.[0];

  if (typeof choice?.message?.content === "string") {
    content = choice.message.content.trim();
  } else if (Array.isArray(choice?.message?.content)) {
    content = choice.message.content
      .map((item: any) => (typeof item === "string" ? item : item?.text || ""))
      .join("")
      .trim();
  }

  const returnedModel = rawResponse.model || selectedModel;

  return {
    content,
    model: returnedModel,
    provider: "openrouter",
    usage: rawResponse.usage
      ? {
          promptTokens:
            rawResponse.usage.promptTokens ?? rawResponse.usage.prompt_tokens,
          completionTokens:
            rawResponse.usage.completionTokens ??
            rawResponse.usage.completion_tokens,
          totalTokens:
            rawResponse.usage.totalTokens ?? rawResponse.usage.total_tokens,
        }
      : undefined,
  };
}
