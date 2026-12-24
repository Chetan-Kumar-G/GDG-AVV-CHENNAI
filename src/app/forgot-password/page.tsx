import { site } from "@/lib/site";
import Card from "./Card";
import { RequestForm } from "./ResetForms";

export const metadata = { title: `Forgot password · ${site.chapter}` };

export default function ForgotPasswordPage() {
  return (
    <Card title="Forgot password">
      <RequestForm />
    </Card>
  );
}
