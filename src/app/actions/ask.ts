"use server";

import { z } from "zod";
import { limitedAsk } from "@/lib/ai/limited-ask";
import { clientIp } from "@/lib/rate-limit";

const questionSchema = z.string().trim().min(2).max(300);

export async function askAssistant(question: string): Promise<{ answer?: string; error?: string }> {
  const q = questionSchema.safeParse(question);
  if (!q.success) return { error: "Ask a question of up to 300 characters." };
  return limitedAsk(q.data, await clientIp());
}
