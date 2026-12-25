import { test } from "node:test";
import assert from "node:assert/strict";
import * as link from "../src/lib/db/telegram-link.ts";

test("a link code works once, expires, and unlinks with the account", { skip: !process.env.FIRESTORE_EMULATOR_HOST }, async () => {
  const user = `tg-${Date.now()}`;
  const old = await link.makeLinkCode(user, 0, Date.now() - 11 * 60_000);
  assert.equal(await link.redeemLinkCode(old, 1), false);
  const code = await link.makeLinkCode(user, 2);
  assert.equal(await link.redeemLinkCode(code.toLowerCase().replace("-", " "), 1), true);
  assert.equal(await link.redeemLinkCode(code, 9), false);
  assert.deepEqual(await link.getLink(1), { userId: user, sv: 2 });
  await link.removeUserTelegram(user);
  assert.equal(await link.getLink(1), null);
});
