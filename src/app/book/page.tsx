import Link from "next/link";
import Logo from "@/components/Logo";
import SeatPickerClient from "@/components/SeatPickerClient";
import { site } from "@/lib/site";

export const metadata = { title: "Book ticket · GDG on Campus" };

export default function BookPage() {
  return (
    <main className="relative">
      <header className="absolute inset-x-0 top-0 z-10 pr-lamp-lane flex items-center justify-between py-4 pl-4 sm:pl-6">
        <Link href="/" className="flex items-center gap-2.5">
          <Logo className="w-10" />
          <span className="text-sm font-semibold">{site.nextEvent.name}</span>
        </Link>
        <span className="hidden text-sm text-ink/60 sm:block">
          {site.nextEvent.date} · {site.nextEvent.venue}
        </span>
      </header>
      <SeatPickerClient />
    </main>
  );
}
