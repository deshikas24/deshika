import { supabase } from "@/lib/supabase/client";

export async function requireUserId(): Promise<string> {
  const { data } = await supabase.auth.getUser();
  if (!data.user) throw new Error("Please log in again.");
  return data.user.id;
}

/** Dashboard counts: total orders and those still pending. */
export function orderSummary(orders: { status: string }[]) {
  return { total: orders.length, pending: orders.filter((o) => o.status === "pending").length };
}

export type ProfileInput = { full_name: string; phone: string; address: string; city: string };

export function validateProfile(p: ProfileInput): string | null {
  if (!p.full_name.trim() || p.full_name.trim().length > 100) return "Please enter your full name (up to 100 characters).";
  if (p.phone.trim() && !/^01[3-9]\d{8}$/.test(p.phone.trim())) return "Enter a valid Bangladeshi mobile number, e.g. 01712345678.";
  if (p.address.length > 300) return "Address must be 300 characters or fewer.";
  if (p.city.length > 80) return "City must be 80 characters or fewer.";
  return null;
}
