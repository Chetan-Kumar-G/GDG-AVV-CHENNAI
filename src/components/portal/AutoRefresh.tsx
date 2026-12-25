"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Re-reads the page now and then, only while someone is looking at it. */
export default function AutoRefresh({ seconds }: { seconds: number }) {
  const router = useRouter();
  useEffect(() => {
    const timer = window.setInterval(() => document.visibilityState === "visible" && router.refresh(), seconds * 1000);
    return () => window.clearInterval(timer);
  }, [router, seconds]);
  return null;
}
