/** The text a phone camera reads as "join this network". */
export function wifiCode(name: string, password: string) {
  const esc = (v: string) => v.replace(/[\\;,:"]/g, "\\$&");
  return `WIFI:T:${password ? "WPA" : "nopass"};S:${esc(name)};${password ? `P:${esc(password)};` : ""};`;
}
