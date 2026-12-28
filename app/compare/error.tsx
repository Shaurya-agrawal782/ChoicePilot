"use client";

import { RouteErrorFallback, type RouteErrorProps } from "@/components/RouteErrorFallback";

export default function CompareError(props: RouteErrorProps) {
  return (
    <RouteErrorFallback
      {...props}
      label="COMPARISON UNAVAILABLE"
      title="Could not compare selected routes."
      message="We ran into a problem loading side-by-side comparison metrics. Retry below or return to your saved list."
      backHref="/dashboard"
      backLabel="← Dashboard"
    />
  );
}
