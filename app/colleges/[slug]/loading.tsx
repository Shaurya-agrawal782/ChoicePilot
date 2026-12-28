import RouteLoadingSkeleton from "@/components/RouteLoadingSkeleton";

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
