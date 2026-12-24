"use client";

import ErrorPage from "./error";
import "./globals.css";

// Only for failures in the layout itself, so it has to bring its own <html>.
export default function GlobalError(props: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body>
        <title>Something went wrong</title>
        <ErrorPage {...props} />
      </body>
    </html>
  );
}
