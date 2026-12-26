"use client";
/**
 * BYOK model factory. The visitor's key lives only in their localStorage and the
 * call goes browser -> provider directly; it never touches this app's server.
 */
import { generateText, type LanguageModel } from "ai";
import { createAnthropic } from "@ai-sdk/anthropic";
import { createOpenAI } from "@ai-sdk/openai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";

export type Provider = "anthropic" | "openai" | "google";
export interface Byok {
  provider: Provider | "mock";
  apiKey: string;
  model: string;
}

export const BYOK_KEY = "byok";

export const PROVIDERS: { id: Provider; label: string; models: string[] }[] = [
  { id: "anthropic", label: "Anthropic", models: ["claude-haiku-4-5", "claude-sonnet-4-6", "claude-opus-4-7"] },
  { id: "openai", label: "OpenAI", models: ["gpt-4o-mini", "gpt-4o", "o1-mini"] },
  { id: "google", label: "Google", models: ["gemini-2.0-flash", "gemini-2.5-pro"] },
];

export function readByok(): Byok | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(BYOK_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<Byok>;
    if (!v.provider || !v.apiKey || !v.model) return null;
    return v as Byok;
  } catch {
    return null;
  }
}

export function getModel(cfg: Byok): LanguageModel {
  switch (cfg.provider) {
    case "anthropic":
      return createAnthropic({
        apiKey: cfg.apiKey,
        headers: { "anthropic-dangerous-direct-browser-access": "true" },
      })(cfg.model);
    case "openai":
      return createOpenAI({ apiKey: cfg.apiKey })(cfg.model);
    case "google":
      return createGoogleGenerativeAI({ apiKey: cfg.apiKey })(cfg.model);
    default:
      throw new Error(`Unknown provider ${cfg.provider}`);
  }
}

/** Run one prompt with the visitor's own key. provider "mock" returns canned output (tests). */
export async function askWithByok(cfg: Byok, prompt: string): Promise<string> {
  if (cfg.provider === "mock") {
    return [
      "Mock AI review (deterministic test output).",
      "1. Scope rows by tenant via public.memberships, not by auth.uid() alone.",
      "2. Add an explicit WITH CHECK on write commands.",
      "3. Restrict to the authenticated role.",
    ].join("\n");
  }
  const { text } = await generateText({ model: getModel(cfg), prompt, maxOutputTokens: 600 });
  return text;
}
