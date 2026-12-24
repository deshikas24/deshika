import { supabase } from "@/lib/supabase/client";
import { STOREFRONT_KEY, normalizeStorefront, type StorefrontSettings } from "./site-settings";

/** Saves only the given fields on top of the latest stored settings, so two admin pages never overwrite each other. */
export async function saveStorefrontFields(patch: Partial<StorefrontSettings>): Promise<StorefrontSettings> {
  const { data, error: readError } = await supabase.from("site_settings").select("value").eq("key", STOREFRONT_KEY).maybeSingle();
  if (readError) throw new Error("Settings couldn't be loaded.");
  const current = normalizeStorefront(data?.value);
  const value = normalizeStorefront({ ...current, ...patch });
  const { error } = await supabase.from("site_settings").upsert({ key: STOREFRONT_KEY, value });
  if (error) throw new Error("Settings couldn't be saved.");
  return value;
}
