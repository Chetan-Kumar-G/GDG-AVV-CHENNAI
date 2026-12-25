// Packs cli/ into public/gdg-cli.tgz, so people can `npm install -g <site>/gdg-cli.tgz`.
// The website's own address is written in as the app's default.
import { execSync } from "node:child_process";
import { copyFileSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const from = (path) => new URL(`../${path}`, import.meta.url);
const work = mkdtempSync(join(tmpdir(), "gdg-cli-"));
const url = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/+$/, "");
let source = readFileSync(from("cli/gdg.mjs"), "utf8");
if (url.startsWith("https://")) source = source.replace(/const DEFAULT_SITE = "[^"]*";/, `const DEFAULT_SITE = ${JSON.stringify(url)};`);
writeFileSync(join(work, "gdg.mjs"), source);
copyFileSync(from("cli/package.json"), join(work, "package.json"));
execSync("npm pack --silent", { cwd: work, stdio: "ignore" });
copyFileSync(join(work, readdirSync(work).find((f) => f.endsWith(".tgz"))), from("public/gdg-cli.tgz"));
rmSync(work, { recursive: true, force: true });
