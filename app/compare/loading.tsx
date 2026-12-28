import RouteLoadingSkeleton from "@/components/RouteLoadingSkeleton";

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
