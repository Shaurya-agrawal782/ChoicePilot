"use client";

import { RouteErrorFallback, type RouteErrorProps } from "@/components/RouteErrorFallback";

export default function PredictorError(props: RouteErrorProps) {
  return (
    <RouteErrorFallback
      {...props}
      label="PREDICTOR ERROR"
      title="Could not load the route predictor."
      message="Something interrupted loading the predictor workspace. Click Try Again to reload."
      backHref="/"
      backLabel="← Home"
    />
  );
}
