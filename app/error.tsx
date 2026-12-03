"use client";

import AppErrorFallback from "@/components/ui/app-error-fallback";

export default function Error({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <AppErrorFallback reset={reset} />;
}
