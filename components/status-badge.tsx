import { Badge } from "@/components/ui";
import { ORDER_STATUS_LABEL, type OrderStatus } from "@/lib/types";

const TONES: Record<OrderStatus, "neutral" | "success" | "warning" | "danger" | "info"> = {
  pending: "warning",
  accepted: "info",
  queued: "info",
  processing: "info",
  printing: "info",
  completed: "success",
  ready_for_collection: "success",
  collected: "success",
  rejected: "danger",
  cancelled: "neutral",
  failed: "danger",
  refund_pending: "warning",
  refunded: "neutral",
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return <Badge tone={TONES[status] ?? "neutral"}>{ORDER_STATUS_LABEL[status] ?? status}</Badge>;
}

export function PaymentBadge({ status }: { status: string }) {
  const tone =
    status === "paid" ? "success" : status === "pending" ? "warning" : status === "failed" ? "danger" : "neutral";
  return <Badge tone={tone}>{status.replace(/_/g, " ")}</Badge>;
}
