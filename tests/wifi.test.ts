import { test } from "node:test";
import assert from "node:assert/strict";
import { wifiCode } from "../src/lib/wifi.ts";

test("Wi-Fi codes escape the characters that would end a field", () => {
  assert.equal(wifiCode("LabNet", "secret123"), "WIFI:T:WPA;S:LabNet;P:secret123;;");
  assert.equal(wifiCode("Open", ""), "WIFI:T:nopass;S:Open;;");
  assert.equal(wifiCode('a;b:c', 'p,"q\\'), 'WIFI:T:WPA;S:a\\;b\\:c;P:p\\,\\"q\\\\;;');
});
