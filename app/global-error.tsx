"use client";

import AppErrorFallback from "@/components/ui/app-error-fallback";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="id">
      <body>
        <AppErrorFallback reset={reset} />
      </body>
    </html>
  );
}
