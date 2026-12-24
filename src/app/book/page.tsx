import { redirect } from "next/navigation";

// Seat booking now happens on each event's page.
export default function BookPage() {
  redirect("/events");
}
