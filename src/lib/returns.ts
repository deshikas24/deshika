import { z } from "zod";

export const RETURN_STATUSES = ["pending", "approved", "rejected", "completed"] as const;
export const returnStatusStyles: Record<string, string> = {
  pending: "bg-primary/15 text-brand-deep",
  approved: "bg-brand-deep text-primary-foreground",
  rejected: "bg-destructive/15 text-destructive",
  completed: "bg-secondary text-secondary-foreground",
};
export const returnReasonSchema = z.string().trim().min(5, "Please explain in a few words (at least 5 letters)").max(1000, "Please keep it under 1000 characters");

/** Only delivered orders can be returned, and only once. */
export function canRequestReturn(orderStatus: string, hasRequest: boolean) {
  return orderStatus === "delivered" && !hasRequest;
}
