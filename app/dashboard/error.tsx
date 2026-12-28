"use client";

import { RouteErrorFallback, type RouteErrorProps } from "@/components/RouteErrorFallback";

export default function DashboardError(props: RouteErrorProps) {
  return (
    <RouteErrorFallback
      {...props}
      label="DASHBOARD ERROR"
      title="Could not load your choice list."
      message="A temporary issue prevented loading your saved counselling routes. Retry below."
      backHref="/"
      backLabel="← Home"
    />
  );
}
