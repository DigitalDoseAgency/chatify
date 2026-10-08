import { OpenRouter } from "@openrouter/sdk";
import { getAiConfig } from "./config";

/**
 * Creates and returns an OpenRouter SDK client instance configured with the current environment settings.
 */
export function getOpenRouterClient(customApiKey?: string): OpenRouter {
  const config = getAiConfig();
  const apiKey = customApiKey || config.apiKey;

  return new OpenRouter({
    apiKey: apiKey || "dummy-key-placeholder",
    httpReferer: process.env.NEXT_PUBLIC_APP_URL || "https://whatsapp-portal.local",
    appTitle: "WhatsApp AI Assistant",
  });
}
