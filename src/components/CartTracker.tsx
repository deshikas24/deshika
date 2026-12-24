import { useEffect } from "react";
import { supabase } from "@/lib/supabase/client";
import { useAuth } from "@/lib/auth";
import { useCart } from "@/lib/cart";

/** Keeps a copy of a signed-in customer's cart so the admin can see carts left behind. */
export function CartTracker() {
  const { user } = useAuth();
  const { items, ready } = useCart();
  useEffect(() => {
    if (!ready || !user?.email || items.length === 0) return;
    const t = window.setTimeout(() => {
      void supabase.from("abandoned_carts").upsert(
        { user_id: user.id, user_email: user.email!, cart_data: items, is_recovered: false },
        { onConflict: "user_id" },
      );
    }, 2000);
    return () => window.clearTimeout(t);
  }, [items, ready, user?.id, user?.email]);
  return null;
}
