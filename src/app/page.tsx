import { Suspense } from "react";
import Community from "@/components/Community";
import Landing from "@/components/Landing";
import HappeningNow from "@/components/portal/HappeningNow";
import PortalHeader from "@/components/portal/PortalHeader";
import SiteFooter from "@/components/SiteFooter";

export default function Home() {
  return (
    <Landing
      header={<PortalHeader floating />}
      footer={<SiteFooter />}
      live={
        <Suspense fallback={null}>
          <HappeningNow wide />
        </Suspense>
      }
      community={<Community wide />}
    />
  );
}
