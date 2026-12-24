// Email through Brevo's HTTP API. Optional: without both settings nothing is sent.

export const isEmailConfigured = () => Boolean(process.env.BREVO_API_KEY && process.env.EMAIL_FROM);

export async function sendEmail(to: { email: string; name: string }, subject: string, text: string, from = "", file?: { name: string; content: string }) {
  if (!isEmailConfigured()) return false;
  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": process.env.BREVO_API_KEY!, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ sender: { email: process.env.EMAIL_FROM, name: from }, to: [to], subject, textContent: text, ...(file ? { attachment: [file] } : {}) }),
    signal: AbortSignal.timeout(10_000),
  }).catch(() => null);
  if (!res?.ok) console.error("[email]", res?.status ?? "unreachable"); // no addresses in logs
  return Boolean(res?.ok);
}
