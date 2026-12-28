import { RouteLoadingSkeleton } from "@/components/RouteStateUI";

export default function PredictorLoading() {
  return <RouteLoadingSkeleton eyebrow="SMART MATCH PREDICTOR" active="predictor" cards={2} />;
}
