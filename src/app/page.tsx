import { Suspense } from "react";
import Community from "@/components/Community";
import Landing from "@/components/Landing";
import HappeningNow from "@/components/portal/HappeningNow";

export default function Home() {
  return (
    <Landing
      live={
        <Suspense fallback={null}>
          <HappeningNow wide />
        </Suspense>
      }
      community={<Community wide />}
    />
  );
}
