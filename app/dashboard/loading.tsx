import { RouteLoadingSkeleton } from "@/components/RouteStateUI";

export default function DashboardLoading() {
  return <RouteLoadingSkeleton eyebrow="ORDERED CHOICE LIST" active="dashboard" cards={3} />;
}
