import { RouteLoadingSkeleton } from "@/components/RouteStateUI";

export default function CollegeDetailLoading() {
  return (
    <RouteLoadingSkeleton
      eyebrow="COLLEGE PROFILE"
      active="colleges"
      backHref="/colleges"
      backLabel="← Colleges"
      cards={2}
    />
  );
}
