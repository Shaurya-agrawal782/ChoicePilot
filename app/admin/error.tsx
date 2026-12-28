"use client";

import { RouteErrorFallback, type RouteErrorProps } from "@/components/RouteErrorFallback";

export default function AdminError(props: RouteErrorProps) {
  return (
    <RouteErrorFallback
      {...props}
      label="ADMIN ERROR"
      title="Admin console encountered an error."
      message="Could not load the admin data management console. Please try again."
      backHref="/dashboard"
      backLabel="← Dashboard"
    />
  );
}
