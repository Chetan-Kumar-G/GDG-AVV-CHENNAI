import { test } from "node:test";
import assert from "node:assert/strict";
import { cosine, runAgent, type Model, type Step } from "../src/lib/ai/agents.ts";

const say = (text: string): Step[] => [{ type: "model_output", content: [{ type: "text", text }] }];
const callTool = (name: string, id: string): Step => ({ type: "function_call", name, id, arguments: {} });

test("runs tool calls, feeds results back, returns the answer", async () => {
  let turn = 0;
  let seen: Step[] = [];
  const model: Model = async ({ input }) => {
    seen = [...input];
    return turn++ === 0 ? [callTool("a", "1"), callTool("missing", "2")] : say("done");
  };
  const tools = [{ name: "a", description: "", parameters: {}, run: async () => ({ ok: true }) }];
  assert.equal(await runAgent({ model, system: "", tools, question: "q", budget: { calls: 5 } }), "done");
  const results = seen.filter((s) => s.type === "function_result");
  assert.deepEqual(results.map((r) => r.call_id), ["1", "2"]);
});

test("stops when the budget runs out", async () => {
  let calls = 0;
  const model: Model = async () => (calls++, [callTool("x", "1")]);
  assert.equal(await runAgent({ model, system: "", tools: [], question: "q", budget: { calls: 3 } }), "");
  assert.equal(calls, 3);
});

test("cosine similarity", () => {
  assert.equal(cosine([1, 0], [1, 0]), 1);
  assert.equal(cosine([1, 0], [0, 1]), 0);
});
