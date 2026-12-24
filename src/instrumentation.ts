import type { Instrumentation } from "next";

export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const [{ reportError }, { after }] = await Promise.all([import("@/lib/alerts"), import("next/server")]);
  // For code that also reaches the browser bundle, so can't import the server-only reporter.
  globalThis.clubReport = (where, err) => {
    try {
      after(() => reportError(where, err));
    } catch {
      void reportError(where, err);
    }
  };
}

// Every error Next.js catches on the server: pages, routes, actions and the daily job.
export const onRequestError: Instrumentation.onRequestError = async (err, _request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { reportError } = await import("@/lib/alerts");
  await reportError(context.routePath, err); // the route's pattern, never the address visited
};
