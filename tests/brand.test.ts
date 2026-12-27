import assert from "node:assert/strict";
import { test } from "node:test";
import { parseSpeakers } from "../src/lib/brand.ts";
import { buildDeck, plain, type DeckInput } from "../src/lib/deck.ts";

const input: DeckInput = {
  title: "Android Study Jam",
  kind: "Study Jam",
  when: "Fri, 25 Dec",
  venue: "AB1 204",
  summary: "Build your first app.",
  description: "## Plan\n\nWe build **one** app. See [the docs](https://example.com).",
  chapter: "GDG on Campus",
  college: "Amrita",
  speakers: parseSpeakers("Priya | Lead | Compose basics | not-a-link | Builds apps\njust a name"),
  agenda: Array.from({ length: 8 }, (_, i) => ({ when: `1${i}:00`, what: "Something" })),
  audience: "Beginners",
  takeaways: ["A working app"],
  prerequisites: ["A laptop"],
  rules: [],
  teamSize: 0,
  busLeaves: "",
};

test("speaker lines need a name, role and talk; only https photos are kept", () => {
  assert.equal(input.speakers.length, 1);
  assert.equal(input.speakers[0].photo, "");
  assert.equal(input.speakers[0].bio, "Builds apps");
});

test("Markdown marks don't reach a slide", () => {
  assert.equal(plain(input.description), "Plan We build one app. See the docs.");
});

test("a deck follows the event: long agendas split, extras only when there is something to say", () => {
  const names = buildDeck(input).talk.map((s) => s.name);
  assert.deepEqual(names, ["Title", "About", "Who it's for", "Set this up now", "Agenda 1", "Agenda 2", "Speaker: Priya", "What you'll leave with"]);
  const hack = buildDeck({ ...input, kind: "Hackathon", teamSize: 4, busLeaves: "17:00", wifi: { name: "club", password: "x" } }).talk.map((s) => s.name);
  assert.ok(hack.includes("How it works") && hack.includes("Getting home") && hack.includes("Wi-Fi"));
  assert.equal(buildDeck(input).posters.length, 2);
});
