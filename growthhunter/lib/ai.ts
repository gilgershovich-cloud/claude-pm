import Anthropic from "@anthropic-ai/sdk";

export const MODEL = "claude-opus-5-5";
// Opt-in server-side fallback: if a request is declined by a safety classifier,
// the API re-runs it on a suitable fallback model inside the same call.
export const FALLBACK_BETA = "server-side-fallback-2026-07-01" as const;

let client: Anthropic | null = null;

export function isAiConfigured(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
}

export function getClient(): Anthropic {
  if (!client) client = new Anthropic();
  return client;
}
