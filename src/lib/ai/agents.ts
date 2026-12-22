// A small agent loop. No imports, so it can be tested with a fake model.

export type Step = { type: string; [key: string]: unknown };
export type ToolSpec = {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
  run: (args: Record<string, unknown>) => Promise<unknown>;
};
export type Model = (request: { system: string; input: Step[]; tools: Omit<ToolSpec, "run">[] }) => Promise<Step[]>;
export type Budget = { calls: number }; // shared by all agents working on one question

export async function runAgent(opts: { model: Model; system: string; tools: ToolSpec[]; question: string; budget: Budget }) {
  const input: Step[] = [{ type: "user_input", content: [{ type: "text", text: opts.question }] }];
  const tools = opts.tools.map(({ name, description, parameters }) => ({ type: "function", name, description, parameters }));

  while (opts.budget.calls > 0) {
    opts.budget.calls--;
    const steps = await opts.model({ system: opts.system, input, tools });
    input.push(...steps); // sent back exactly as received, which keeps the model's thought signatures

    const calls = steps.filter((s) => s.type === "function_call");
    if (calls.length === 0) return textOf(steps);

    const results = await Promise.all(
      calls.map(async (call) => {
        const tool = opts.tools.find((t) => t.name === call.name);
        let result: unknown;
        try {
          result = tool ? await tool.run((call.arguments ?? {}) as Record<string, unknown>) : { error: "Unknown tool" };
        } catch (err) {
          console.error("[agent]", call.name, err);
          result = { error: "That lookup failed" };
        }
        return { type: "function_result", name: call.name, call_id: call.id, result: [{ type: "text", text: JSON.stringify(result) }] };
      })
    );
    input.push(...results);
  }
  return "";
}

export function textOf(steps: Step[]) {
  return steps
    .filter((s) => s.type === "model_output")
    .flatMap((s) => (s.content ?? []) as { type: string; text?: string }[])
    .map((c) => (c.type === "text" ? (c.text ?? "") : ""))
    .join("")
    .trim();
}

export function cosine(a: number[], b: number[]) {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
}
