#!/usr/bin/env node
// GDG on Campus in your terminal. No dependencies. The website decides what every page shows
// and what may be done; this draws it and asks the questions.
import { chmodSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { pathToFileURL } from "node:url";

const DEFAULT_SITE = "https://gdg-avv-chennai.vercel.app";
const CONFIG = process.env.GDG_CONFIG || join(homedir(), ".gdg-cli.json");

/* ---------- looks ---------- */

const color = process.stdout.isTTY ? !("NO_COLOR" in process.env) : Boolean(process.env.FORCE_COLOR);
const paint = (code) => (text) => (color ? `\x1b[${code}m${text}\x1b[0m` : String(text));
const [bold, dim, red, green, yellow, blue, cyan] = [1, 2, 31, 32, 33, 34, 36].map(paint);
const badge = (text, code) => (color ? `\x1b[${code};1m ${text} \x1b[0m` : `[${text}]`);

const banner = () =>
  `\n  ${blue("<")}${red("/")}${yellow("/")}${green(">")}  ${bold(blue("G") + red("D") + yellow("G") + " " + green("on Campus"))}\n`;
const heading = (text) => `\n  ${bold(text)}\n  ${dim("─".repeat(Math.min(48, (process.stdout.columns || 60) - 4)))}`;
const row = (tone, text) => `  ${tone("▍")} ${text}`;

/** Text from the website is shown as text: it can't move the cursor, recolour or hide anything. */
export const clean = (value) =>
  typeof value === "string"
    ? value.replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, "").replace(/[\t\n]+/g, value.length > 200 ? "\n" : " ")
    : Array.isArray(value)
      ? value.map(clean)
      : value && typeof value === "object"
        ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k, clean(v)]))
        : value;

export function until(iso, now = Date.now()) {
  const m = Math.max(0, Math.round((Date.parse(iso) - now) / 60000));
  const [d, h] = [Math.floor(m / 1440), Math.floor(m / 60) % 24];
  return d ? `${d}d ${h}h` : h ? `${h}h ${m % 60}m` : `${m}m`;
}
const when = (iso) => new Date(iso).toLocaleString("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

function bar(part, whole, width = 20) {
  const full = Math.min(width, Math.round((part / whole) * width));
  return green("█".repeat(full)) + dim("░".repeat(width - full));
}

/* ---------- screens ---------- */

export function eventCard(e, now = Date.now()) {
  const over = Date.parse(e.ends) < now;
  const live = !over && Date.parse(e.startsAt) <= now;
  const tone = e.cancelled ? red : over ? dim : live ? green : blue;
  const state = e.cancelled ? badge("CANCELLED", 41) : live ? badge("LIVE", 42) : over ? dim("over") : cyan(`starts in ${until(e.startsAt, now)}`);
  const you = e.status === "waitlist" ? yellow(`waitlist #${e.place}`) : e.attended ? green("attended") : green("you're going");
  const lines = [
    row(tone, `${bold(e.title)}  ${state}`),
    row(tone, dim(`${e.kind} · ${when(e.startsAt)}${e.venue ? ` · ${e.venue}` : ""} · ${e.slug}`)),
    row(tone, [you, e.team && `team ${bold(e.team)}`, e.seat && `seat ${bold(e.seat)}`].filter(Boolean).join(dim("  ·  "))),
  ];
  if (e.capacity) lines.push(row(tone, `${bar(e.going, e.capacity)} ${e.going}/${e.capacity} seats`));
  else lines.push(row(tone, dim(`${e.going} going`)));
  if (e.resultsAt && !e.results && Date.parse(e.resultsAt) > now) lines.push(row(tone, yellow(`results in ${until(e.resultsAt, now)}`)));
  if (e.results) lines.push(row(tone, yellow(bold("Results"))), ...e.results.split("\n").map((l) => row(tone, `  ${l.replace(/\*\*(.+?)\*\*/g, (_, word) => bold(word))}`)));
  return lines.join("\n");
}

export function rivals(events) {
  if (!events.length) return dim("\n  You aren't signed up for a matching event.");
  return events
    .map((e) => {
      const head = heading(`${e.title} ${dim(`· ${e.going} going`)}`);
      if (!e.teams.length) return `${head}\n  ${dim("People sign up on their own here, so only the count is shown.")}`;
      return `${head}\n${e.teams.map((t) => `  ${t.yours ? green("▶") : dim("•")} ${t.yours ? bold(green(t.name)) : t.name} ${dim(`(${t.members})`)}`).join("\n")}`;
    })
    .join("\n");
}

export function scoreboard(c, now = Date.now()) {
  const phase = {
    upcoming: cyan(`starts in ${until(c.startsAt, now)}`),
    running: `${badge("LIVE", 42)} ${until(c.endsAt, now)} left`,
    frozen: `${badge("FROZEN", 44)} ${until(c.endsAt, now)} left`,
    ended: dim("over"),
  }[c.phase];
  const top = Math.max(1, ...c.rows.map((r) => r.score));
  const rows = c.rows.map((r) => {
    const medal = r.score > 0 && r.rank <= 3 ? [yellow, dim, red][r.rank - 1]("●") : " ";
    const name = r.name.length > 22 ? `${r.name.slice(0, 21)}…` : r.name.padEnd(22);
    return `  ${medal} ${String(r.rank).padStart(3)}  ${r.yours ? bold(green(name)) : name} ${bar(Math.max(0, r.score), top, 14)} ${bold(String(r.score).padStart(5))} ${dim(`${r.solved} solved`)}`;
  });
  return [heading(`${c.title}  ${phase}`), ...rows, `  ${dim(`${c.teams} teams · you're on ${c.team}`)}`].join("\n");
}

export function dashboard(data, now = Date.now()) {
  const coming = data.events.filter((e) => Date.parse(e.ends) >= now);
  const past = data.events.filter((e) => Date.parse(e.ends) < now).slice(-3);
  return [
    banner(),
    `  Hi ${bold(data.name)} 👋`,
    heading("Your events"),
    coming.length ? coming.map((e) => eventCard(e, now)).join("\n\n") : dim("  Nothing coming up. Sign up on the website."),
    ...(past.length ? [heading("Recently"), past.map((e) => eventCard(e, now)).join("\n\n")] : []),
    ...data.contests.map((c) => scoreboard(c, now)),
    `\n  ${dim("gdg events · gdg tickets · gdg help")}\n`,
  ].join("\n");
}

const HELP = `${banner()}
  ${bold("gdg login")}           connect this computer to your account
  ${bold("gdg")}                 your events, then a menu of everything
  ${bold("gdg events")}          all events: sign up, cancel, pick a seat
  ${bold("gdg event")} <name>    one event
  ${bold("gdg tickets")}         entry codes and certificates
  ${bold("gdg")} news | polls | learn | ask | projects | resources
      findteam | leaderboard | store | people | tasks | profile
  ${bold("gdg rivals")} [name]   who else is competing
  ${bold("gdg ctf")}             capture the flag (--watch for a live scoreboard)
  ${bold("gdg logout")}          disconnect

  ${dim("--site <url>  use another copy of the website (with login)")}
`;

/** A page as the website describes it. Buttons are numbered. */
export function page(p) {
  const tones = { title: bold, dim, good: green, warn: yellow, bad: red };
  const out = [heading(p.title)];
  for (const line of p.lines) {
    if (typeof line === "string") out.push(...markup(line).split("\n").map((l) => `  ${l}`));
    else if (line.qr) out.push(...line.qr.split("\n").map((l) => `  ${color ? `\x1b[30;47m${l}\x1b[0m` : l}`));
    else out.push(...markup(line.text).split("\n").map((l) => `  ${(tones[line.tone] ?? String)(l)}`));
  }
  if (p.options.length) out.push("", ...p.options.map((o, i) => `  ${cyan(String(i + 1).padStart(2))}  ${o.label}${o.url ? dim(" ↗") : ""}`));
  return out.join("\n");
}
const markup = (text) => text.replace(/\*\*(.+?)\*\*/g, (_, word) => bold(word));

/** One line at a time, so it works the same typed or piped. */
function prompter() {
  const rl = createInterface({ input: process.stdin, terminal: false });
  const lines = rl[Symbol.asyncIterator]();
  return {
    async ask(question) {
      process.stdout.write(`  ${question} ${cyan("›")} `);
      const next = await lines.next();
      return next.done ? null : next.value.trim();
    },
    close: () => rl.close(),
  };
}

/** Asks for what a button needs. Null if they back out. */
async function fill(option, io) {
  const fields = { ...option.set };
  for (const f of option.fields ?? []) {
    for (;;) {
      const hint = f.yes ? " (y/n)" : f.value ? dim(` [${f.value}] Enter keeps it, - clears it`) : f.optional ? dim(" (Enter to skip)") : "";
      const answer = await io.ask(`${f.label}${hint}`);
      if (answer === null) return null;
      if (f.yes) {
        if (/^y(es)?$/i.test(answer)) fields[f.name] = "on";
        else if (!f.optional) return null;
      } else if (answer === "" && !f.value && !f.optional) continue;
      else fields[f.name] = answer === "" ? (f.value ?? "") : answer === "-" && f.value ? "" : answer;
      break;
    }
  }
  if (option.confirm && !/^y(es)?$/i.test((await io.ask(`${option.confirm} (y/n)`)) ?? "")) return null;
  return fields;
}

/** Shows a page, then follows the numbers typed until they quit. */
async function browse(config, start, io) {
  const site = siteAddress(config.site);
  const load = ([name, arg = ""]) => call(site, `/api/cli/view?${new URLSearchParams({ page: name, arg })}`, { token: config.token });
  const trail = [start];
  let current = await load(start);
  console.log(page(current));
  for (;;) {
    const answer = await io.ask(dim(`number${trail.length > 1 ? ", b back" : ""}, m menu, q quit`));
    if (answer === null || answer === "q") return;
    if (answer === "b" && trail.length > 1) trail.pop();
    else if (answer === "m") trail.push(["home"]);
    else {
      const option = current.options[Number(answer) - 1];
      if (!option) continue;
      if (option.url) {
        console.log(`\n  Open ${bold(cyan(option.url))}\n`);
        continue;
      }
      if (option.go) trail.push(option.go);
      else {
        const fields = await fill(option, io);
        if (!fields) {
          console.log(dim("  Left as it was."));
          continue;
        }
        const done = await call(site, "/api/cli/do", { token: config.token, body: { action: option.do, args: option.args, fields } }).catch((err) => ({ error: err.message }));
        console.log(done.error ? `\n  ${red("✖")} ${done.error}` : `\n  ${green("✔")} ${markup(done.ok)}`);
      }
    }
    current = await load(trail.at(-1));
    console.log(page(current));
  }
}

/* ---------- talking to the website ---------- */

/** Your token is only ever sent over HTTPS, or to this computer. */
export function siteAddress(value) {
  const url = new URL(value);
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (url.protocol !== "https:" && !(local && url.protocol === "http:")) throw new Error("The site address must start with https://");
  return url.origin;
}

async function call(site, path, { token, body } = {}) {
  const res = await fetch(`${site}${path}`, {
    method: /^\/api\/cli\/(me|view)/.test(path) ? "GET" : "POST",
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body && JSON.stringify(body),
    redirect: "error",
    signal: AbortSignal.timeout(20_000),
  }).catch(() => {
    throw new Error(`Couldn't reach ${site}`);
  });
  const data = clean(await res.json().catch(() => ({})));
  if (!res.ok) throw new Error(data.error || `The website answered ${res.status}`);
  return data;
}

const saved = () => {
  try {
    return JSON.parse(readFileSync(CONFIG, "utf8"));
  } catch {
    return null;
  }
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function login(site) {
  const start = await call(site, "/api/cli/login");
  console.log(`${banner()}\n  1. Open ${bold(cyan(start.url))}\n  2. Sign in and enter this code:\n\n        ${badge(start.userCode, 44)}\n`);
  process.stdout.write(dim("  Waiting for you to approve it "));
  const end = Date.now() + start.expiresIn * 1000;
  while (Date.now() < end) {
    await sleep(start.interval * 1000);
    const answer = await call(site, "/api/cli/token", { body: { deviceCode: start.deviceCode } });
    if (answer.status === "ok") {
      writeFileSync(CONFIG, JSON.stringify({ site, token: answer.token }), { mode: 0o600 });
      chmodSync(CONFIG, 0o600);
      console.log(`\n\n  ${green("✔")} Connected. Run ${bold("gdg")} to see your events.\n`);
      return;
    }
    if (answer.status !== "pending") break;
    process.stdout.write(dim("."));
  }
  throw new Error("That code expired. Run gdg login again.");
}

const PAGES = ["menu", "events", "event", "tickets", "news", "polls", "learn", "ask", "findteam", "projects", "resources", "leaderboard", "store", "people", "gallery", "sponsors", "tasks", "apply", "propose", "profile", "more", "rivals", "ctf"];
const typing = () => process.stdin.isTTY || Boolean(process.env.GDG_INTERACTIVE);

export async function main(argv) {
  const siteAt = argv.indexOf("--site");
  const chosen = siteAt >= 0 ? argv.splice(siteAt, 2)[1] : process.env.GDG_SITE;
  const watch = argv.includes("--watch");
  const [command = "", ...rest] = argv.filter((a) => a !== "--watch");

  if (["help", "--help", "-h"].includes(command)) return console.log(HELP);
  if (command === "login") return login(siteAddress(chosen || DEFAULT_SITE));
  const config = saved();
  if (command === "logout") {
    if (config) await call(siteAddress(config.site), "/api/cli/logout", { token: config.token }).catch(() => {});
    rmSync(CONFIG, { force: true });
    return console.log("\n  Disconnected.\n");
  }
  if (command && !PAGES.includes(command)) throw new Error(`Unknown command "${command}". Try: gdg help`);
  if (!config) throw new Error("You're not connected. Run: gdg login");

  const load = () => call(siteAddress(config.site), "/api/cli/me", { token: config.token });
  const show = (data) => {
    if (command === "rivals") {
      const word = rest.join(" ").toLowerCase();
      const list = data.events.filter((e) => !e.cancelled && (word ? `${e.title} ${e.slug}`.toLowerCase().includes(word) : Date.parse(e.ends) >= Date.now()));
      return `${rivals(list)}\n${data.contests.map((c) => scoreboard(c)).join("\n")}\n`;
    }
    if (command === "ctf") return data.contests.length ? `${data.contests.map((c) => scoreboard(c)).join("\n")}\n` : dim("\n  You aren't in a contest.\n");
    return dashboard(data);
  };

  if (watch) {
    for (;;) {
      const screen = show(await load());
      process.stdout.write(`\x1b[2J\x1b[H${screen}\n  ${dim("Updates every 20 seconds. Ctrl+C to stop.")}\n`);
      await sleep(20_000);
    }
  }
  if (command === "rivals") return console.log(show(await load()));
  let start = command ? [command === "menu" ? "home" : command, rest.join("-").toLowerCase()] : ["home"];
  if (command === "event" && !rest.length) start = ["events"];
  if (!command) {
    console.log(show(await load()));
    if (!typing()) return;
  }
  const io = prompter();
  try {
    if (typing()) await browse(config, start, io);
    else console.log(page(await call(siteAddress(config.site), `/api/cli/view?${new URLSearchParams({ page: start[0], arg: start[1] ?? "" })}`, { token: config.token })));
  } finally {
    io.close();
  }
}

// Run when started as a command, not when a test imports it.
if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  main(process.argv.slice(2)).catch((err) => {
    console.error(`\n  ${red("✖")} ${err.message}\n`);
    process.exitCode = 1;
  });
}
