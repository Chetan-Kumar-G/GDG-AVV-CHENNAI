import Link from "next/link";
import type { ComponentProps } from "react";

/** A menu link. The contest area is opened with a full page load, so its own security policy applies. */
export default function NavLink({ href, ...rest }: ComponentProps<"a"> & { href: string }) {
  return href.startsWith("/ctf") ? <a href={href} {...rest} /> : <Link href={href} {...rest} />;
}
