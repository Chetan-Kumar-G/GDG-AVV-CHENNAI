import { telegramCode, telegramDisconnect } from "@/app/actions/telegram";
import ActionButton from "@/components/portal/ActionButton";
import SimpleForm from "@/components/portal/SimpleForm";
import { listLinks } from "@/lib/db/telegram-link";

export default async function TelegramCard({ userId }: { userId: string }) {
  if (!process.env.TELEGRAM_BOT_TOKEN) return null;
  const linked = (await listLinks(userId)).length > 0;
  return (
    <section className="mt-6 rounded-3xl bg-surface p-6 ring-1 ring-ink/5 sm:p-8">
      <h2 className="text-lg font-semibold">Telegram alerts</h2>
      <p className="mb-4 mt-1 text-sm text-ink/60">
        {linked
          ? "Connected. Coordinator alerts and announcements for your events arrive on Telegram."
          : "Link our bot to get alerts on your phone, ask for help with /sos, and see the Wi-Fi for your event."}
      </p>
      <SimpleForm action={telegramCode} label={linked ? "Link another chat" : "Get a link code"}>
        {null}
      </SimpleForm>
      {linked && (
        <div className="mt-3">
          <ActionButton action={telegramDisconnect} variant="light" confirmText="Disconnect Telegram?">
            Disconnect
          </ActionButton>
        </div>
      )}
    </section>
  );
}
