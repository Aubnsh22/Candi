/**
 * Groq AI client wrapper.
 * - Reads the API key from the environment (never hardcoded).
 * - Provides a typed JSON-completion helper with graceful degradation:
 *   if no key is configured, callers fall back to deterministic logic.
 */
import Groq from "groq-sdk";
import { logger } from "@/lib/logger";

const apiKey = process.env.GROQ_API_KEY;
const model = process.env.GROQ_MODEL || "llama-3.3-70b-versatile";

let client: Groq | null = null;

export function getGroq(): Groq | null {
  if (!apiKey) return null;
  if (!client) client = new Groq({ apiKey });
  return client;
}

export function isGroqEnabled(): boolean {
  return Boolean(apiKey);
}

interface CompletionOptions {
  system: string;
  user: string;
  temperature?: number;
  maxTokens?: number;
}

/** Plain text completion. Returns null if Groq is not configured or fails. */
export async function complete(opts: CompletionOptions): Promise<string | null> {
  const groq = getGroq();
  if (!groq) return null;
  try {
    const res = await groq.chat.completions.create({
      model,
      temperature: opts.temperature ?? 0.4,
      max_tokens: opts.maxTokens ?? 1500,
      messages: [
        { role: "system", content: opts.system },
        { role: "user", content: opts.user },
      ],
    });
    return res.choices[0]?.message?.content?.trim() ?? null;
  } catch (err) {
    logger.error("Groq completion failed", { err: String(err) });
    return null;
  }
}

/** JSON completion: instructs the model to return strict JSON and parses it. */
export async function completeJson<T>(opts: CompletionOptions): Promise<T | null> {
  const groq = getGroq();
  if (!groq) return null;
  try {
    const res = await groq.chat.completions.create({
      model,
      temperature: opts.temperature ?? 0.2,
      max_tokens: opts.maxTokens ?? 2000,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: opts.system },
        { role: "user", content: opts.user },
      ],
    });
    const content = res.choices[0]?.message?.content;
    if (!content) return null;
    return JSON.parse(content) as T;
  } catch (err) {
    logger.error("Groq JSON completion failed", { err: String(err) });
    return null;
  }
}
