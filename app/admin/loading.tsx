import { RouteLoadingSkeleton } from "@/components/RouteStateUI";

export default function AdminLoading() {
  return <RouteLoadingSkeleton eyebrow="CHOICEPILOT ADMIN" active="admin" cards={2} />;
}
