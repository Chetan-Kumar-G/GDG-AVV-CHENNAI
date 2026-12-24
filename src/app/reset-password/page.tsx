import { Suspense } from "react";
import { site } from "@/lib/site";
import Card from "../forgot-password/Card";
import { NewPasswordForm } from "../forgot-password/ResetForms";

// Not for search engines. (The site's referrer policy already keeps the token from other sites.
// "no-referrer" would break the form: the server would see no origin and refuse it.)
export const metadata = { title: `New password · ${site.chapter}`, robots: { index: false } };

export default function ResetPasswordPage(props: PageProps<"/reset-password">) {
  return (
    <Card title="Choose a new password">
      <Suspense fallback={<p className="text-sm text-ink/50">Loading…</p>}>
        <Content searchParams={props.searchParams} />
      </Suspense>
    </Card>
  );
}

async function Content({ searchParams }: { searchParams: PageProps<"/reset-password">["searchParams"] }) {
  const { token } = await searchParams;
  return typeof token === "string" ? <NewPasswordForm token={token} /> : <p className="text-sm">That link is incomplete. Open it from the email again.</p>;
}
