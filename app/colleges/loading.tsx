import { RouteLoadingSkeleton } from "@/components/RouteStateUI";

export default function CollegesLoading() {
  return <RouteLoadingSkeleton eyebrow="COLLEGE EXPLORER" active="colleges" cards={4} />;
}
