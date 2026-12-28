"use client";

import { RouteErrorFallback, type RouteErrorProps } from "@/components/RouteErrorFallback";

export default function CollegesError(props: RouteErrorProps) {
  return (
    <RouteErrorFallback
      {...props}
      label="EXPLORER UNAVAILABLE"
      title="Could not load college explorer."
      message="We ran into a temporary issue loading the college catalog. Please retry in a moment."
      backHref="/"
      backLabel="← Home"
    />
  );
}
