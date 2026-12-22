import "server-only";
import type { Model, Step } from "./agents";

// Gemini over plain REST. https://ai.google.dev/gemini-api/docs
const BASE = "https://generativelanguage.googleapis.com/v1beta";
export const EMBED_DIMENSIONS = 768;
const EMBED_MODEL = "gemini-embedding-2";

export const isAiConfigured = () => Boolean(process.env.GEMINI_API_KEY);

// Google sometimes answers "busy, try again" for a moment, so wait briefly and try again.
const BUSY = [429, 500, 502, 503, 504];
const WAITS_MS = [1000, 3000];

async function call<T>(path: string, body: unknown) {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(`${BASE}/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY ?? "" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(30_000),
      cache: "no-store",
    });
    if (res.ok) return (await res.json()) as T;
    const error = `Gemini ${res.status}: ${(await res.text()).slice(0, 500)}`;
    if (!BUSY.includes(res.status) || attempt >= WAITS_MS.length) throw new Error(error);
    await new Promise((done) => setTimeout(done, WAITS_MS[attempt]));
  }
}

export const gemini: Model = async ({ system, input, tools }) => {
  const data = await call<{ steps?: Step[] }>("interactions", {
    model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
    system_instruction: system,
    input,
    tools,
    store: false, // Google keeps no conversation history
  });
  return data.steps ?? [];
};

// gemini-embedding-2 takes the task as part of the text.
export const asDocument = (title: string, text: string) => `title: ${title} | text: ${text}`;
export const asQuery = (text: string) => `task: search result | query: ${text}`;

export async function embed(text: string) {
  const data = await call<{ embedding?: { values?: number[] } }>(`models/${EMBED_MODEL}:embedContent`, {
    content: { parts: [{ text }] },
    output_dimensionality: EMBED_DIMENSIONS,
  });
  if (!data.embedding?.values) throw new Error("Gemini returned no embedding");
  return data.embedding.values;
}
