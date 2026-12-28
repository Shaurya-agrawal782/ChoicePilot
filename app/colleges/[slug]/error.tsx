"use client";

import { RouteErrorFallback, type RouteErrorProps } from "@/components/RouteErrorFallback";

export default function CollegeDetailError(props: RouteErrorProps) {
  return (
    <RouteErrorFallback
      {...props}
      label="PROFILE UNAVAILABLE"
      title="Could not load college profile."
      message="We could not retrieve this institute's branches and cutoffs right now. Try refreshing below."
      backHref="/colleges"
      backLabel="← Back to Colleges"
    />
  );
}
