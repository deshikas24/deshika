import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { supabase } from "@/lib/supabase/client";
import { useAuth } from "./auth";

export const WISHLIST_KEY = "comfortz-wishlist";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Reads the guest wishlist; anything that isn't a product ID is dropped. */
export function readWishlist(raw: string | null): string[] {
  try {
    const v: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === "string" && UUID.test(x)))].slice(0, 200) : [];
  } catch { return []; }
}

type WishlistState = { ids: string[]; has: (id: string) => boolean; toggle: (id: string) => Promise<boolean>; isGuest: boolean; ready: boolean };
const Ctx = createContext<WishlistState | null>(null);

export function WishlistProvider({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const [ids, setIds] = useState<string[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (loading) return;
    let cancelled = false;
    // A different person (or nobody) is signed in now: never keep showing the previous person's saves.
    setIds([]);
    setReady(false);
    (async () => {
      let local: string[] = [];
      try { local = readWishlist(localStorage.getItem(WISHLIST_KEY)); } catch { /* storage blocked */ }
      if (!user) { if (!cancelled) { setIds(local); setReady(true); } return; }
      // Move guest saves into the account once the customer signs in.
      if (local.length) {
        const { error } = await supabase.from("wishlists").upsert(local.map((product_id) => ({ user_id: user.id, product_id })), { onConflict: "user_id,product_id", ignoreDuplicates: true });
        if (!error) try { localStorage.removeItem(WISHLIST_KEY); } catch { /* ignore */ }
      }
      const { data } = await supabase.from("wishlists").select("product_id").eq("user_id", user.id);
      if (!cancelled) { setIds((data ?? []).map((r) => r.product_id)); setReady(true); }
    })();
    return () => { cancelled = true; };
  }, [user?.id, loading]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = useCallback(async (id: string) => {
    const on = !ids.includes(id);
    const next = on ? [...ids, id] : ids.filter((x) => x !== id);
    setIds(next);
    if (!user) {
      try { localStorage.setItem(WISHLIST_KEY, JSON.stringify(next)); } catch { /* ignore */ }
      return on;
    }
    const { error } = on
      ? await supabase.from("wishlists").insert({ user_id: user.id, product_id: id })
      : await supabase.from("wishlists").delete().eq("user_id", user.id).eq("product_id", id);
    if (error && error.code !== "23505") { setIds(ids); throw new Error("Couldn't update your wishlist. Please try again."); }
    return on;
  }, [ids, user]);

  return <Ctx.Provider value={{ ids, has: (id) => ids.includes(id), toggle, isGuest: !user, ready }}>{children}</Ctx.Provider>;
}

export function useWishlist() { const w = useContext(Ctx); if (!w) throw new Error("WishlistProvider is required"); return w; }
