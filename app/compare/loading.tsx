import { RouteLoadingSkeleton } from "@/components/RouteStateUI";

export default function CompareLoading() {
  return (
    <RouteLoadingSkeleton
      eyebrow="ROUTE COMPARISON"
      backHref="/predictor"
      backLabel="← Predictor"
      cards={2}
    />
  );
}
