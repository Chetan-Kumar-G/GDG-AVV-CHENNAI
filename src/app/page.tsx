import { Suspense } from "react";
import Community from "@/components/Community";
import Landing from "@/components/Landing";
import HappeningNow from "@/components/portal/HappeningNow";
import AccountLink from "@/components/portal/AccountLink";
import { disabledFeatures } from "@/lib/features-cache";

export default async function Home() {
  return (
    <Landing
      off={await disabledFeatures()}
      account={
        <Suspense fallback={null}>
          <AccountLink />
        </Suspense>
      }
      live={
        <Suspense fallback={null}>
          <HappeningNow wide />
        </Suspense>
      }
      community={<Community wide />}
    />
  );
}
