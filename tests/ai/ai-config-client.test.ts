import { describe, it, expect, beforeEach, afterEach } from "bun:test";
import { getAiConfig } from "@/lib/ai/config";
import { generateAiChatCompletion } from "@/lib/ai/client";

describe("AI Configuration & Client (OpenRouter)", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  describe("getAiConfig", () => {
    it("loads default openai/gpt-4o-mini and standard OpenRouter baseURL", () => {
      delete process.env.OPENROUTER_API_KEY;
      delete process.env.OPENROUTER_MODEL;
      delete process.env.MODEL;
      delete process.env.AI_MODEL;
      delete process.env.OPENROUTER_BASE_URL;

      const config = getAiConfig();
      expect(config.provider).toBe("openrouter");
      expect(config.model).toBe("openai/gpt-4o-mini");
      expect(config.baseURL).toBe("https://openrouter.ai/api/v1");
      expect(config.maxTokens).toBe(450);
      expect(config.temperature).toBe(0.7);
    });

    it("respects custom OPENROUTER_API_KEY, OPENROUTER_MODEL, and OPENROUTER_BASE_URL", () => {
      delete process.env.MODEL;
      delete process.env.AI_MODEL;
      process.env.OPENROUTER_API_KEY = "sk-or-v1-custom-key-123";
      process.env.OPENROUTER_MODEL = "meta-llama/llama-3.3-70b-instruct";
      process.env.OPENROUTER_BASE_URL = "https://custom.openrouter.proxy/api/v1";

      const config = getAiConfig();
      expect(config.provider).toBe("openrouter");
      expect(config.apiKey).toBe("sk-or-v1-custom-key-123");
      expect(config.model).toBe("meta-llama/llama-3.3-70b-instruct");
      expect(config.baseURL).toBe("https://custom.openrouter.proxy/api/v1");
    });
  });

  describe("generateAiChatCompletion error handling", () => {
    it("throws a clear error when OPENROUTER_API_KEY is missing", async () => {
      delete process.env.OPENROUTER_API_KEY;

      expect(
        generateAiChatCompletion({
          messages: [{ role: "user", content: "Hello" }],
        })
      ).rejects.toThrow("OPENROUTER_API_KEY is not configured");
    });

    it("throws a helpful error when an OpenAI project key (sk-proj-) is mistakenly passed", async () => {
      process.env.OPENROUTER_API_KEY = "sk-proj-openai-key-sample";

      expect(
        generateAiChatCompletion({
          messages: [{ role: "user", content: "Hello" }],
        })
      ).rejects.toThrow("OpenRouter requires an OpenRouter API key");
    });
  });
});
