import { type Plan } from "@/lib/db/schema/plans";
import { type AdminSubscriptionDetail } from "@/lib/db/queries/subscriptions";

export type SortField =
  | "tenant"
  | "plan"
  | "subscribedAt"
  | "status"
  | "periodEnd"
  | "totalPaid";

export type SortDirection = "asc" | "desc";

export type StatusFilterOption =
  | "all"
  | "active"
  | "trialing"
  | "past_due"
  | "canceled"
  | "unpaid"
  | "incomplete";

export interface SubscriptionMetricsData {
  total: number;
  active: number;
  trialing: number;
  pastDue: number;
  canceled: number;
  mrr: number;
}

export interface AdminSubscriptionsViewProps {
  availablePlans: Plan[];
  showToast: (msg: string, type?: "success" | "error") => void;
}
