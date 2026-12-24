import { Suspense, type ReactNode } from "react";
import { notFound } from "next/navigation";
import { featureOn } from "@/lib/features-cache";
import type { FeatureKey } from "@/lib/features";

async function Check({ feature, children }: { feature: FeatureKey; children: ReactNode }) {
  if (!(await featureOn(feature))) notFound();
  return children;
}

/** Wraps a page that an admin can switch off. */
export default function FeatureGate(props: { feature: FeatureKey; children: ReactNode }) {
  return (
    <Suspense fallback={null}>
      <Check {...props} />
    </Suspense>
  );
}
