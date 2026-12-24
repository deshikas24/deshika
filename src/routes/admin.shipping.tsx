import { pageHead } from "@/lib/seo";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase/client";
import { shippingQuery } from "@/lib/catalog.queries";
import { SHIPPING_KEY, DEFAULT_SHIPPING, type ShippingSettings, type AccountType } from "@/lib/shipping";
import { inputCls } from "@/components/AuthCard";
import { Switch } from "@/components/ui/switch";

export const Route = createFileRoute("/admin/shipping")({ staticData: { sitemap: false }, head: () => pageHead({ path: "/admin/shipping", title: "Payment and delivery settings — Comfort Z Admin", description: "Manage payment and delivery settings for your Comfort Z store.", noindex: true }), component: PaymentSettingsPage });

type Form = Omit<ShippingSettings, "insideDhaka" | "outsideDhaka" | "bkashFeePercent"> & { insideDhaka: string; outsideDhaka: string; bkashFeePercent: string };
const toForm = (s: ShippingSettings): Form => ({ ...s, insideDhaka: String(s.insideDhaka), outsideDhaka: String(s.outsideDhaka), bkashFeePercent: String(s.bkashFeePercent) });

function PaymentSettingsPage() {
  const { data } = useQuery(shippingQuery);
  const qc = useQueryClient();
  const [form, setForm] = useState<Form>(toForm(DEFAULT_SHIPPING));
  const [busy, setBusy] = useState(false);
  useEffect(() => { setForm(toForm(data ?? DEFAULT_SHIPPING)); }, [data]);
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const inside = Number(form.insideDhaka), outside = Number(form.outsideDhaka), pct = Number(form.bkashFeePercent || "0");
    if (form.insideDhaka === "" || form.outsideDhaka === "" || ![inside, outside].every((n) => Number.isFinite(n) && n >= 0 && n <= 100000)) return toast.error("Delivery charges must be numbers between 0 and 100,000.");
    if (!Number.isFinite(pct) || pct < 0 || pct > 10) return toast.error("bKash fee must be between 0 and 10%.");
    const phone = /^01[3-9]\d{8}$/;
    if (!phone.test(form.bkashNumber.trim()) || !phone.test(form.nagadNumber.trim())) return toast.error("Enter valid 11-digit mobile numbers, like 01712345678.");
    if (!form.codEnabled && !form.bkashEnabled && !form.nagadEnabled) return toast.error("Keep at least one payment method switched on.");
    const value: ShippingSettings = { ...form, insideDhaka: inside, outsideDhaka: outside, bkashFeePercent: pct, bkashNumber: form.bkashNumber.trim(), nagadNumber: form.nagadNumber.trim(), codNote: form.codNote.trim(), bkashNote: form.bkashNote.trim(), nagadNote: form.nagadNote.trim() };
    setBusy(true);
    const { error } = await supabase.from("site_settings").upsert({ key: SHIPPING_KEY, value });
    setBusy(false);
    if (error) return toast.error("Couldn't save payment settings.");
    await qc.invalidateQueries({ queryKey: shippingQuery.queryKey });
    toast.success("Payment settings saved.");
    return undefined;
  }

  const input = (k: "insideDhaka" | "outsideDhaka" | "bkashNumber" | "nagadNumber" | "bkashFeePercent", label: string, numeric: boolean) => (
    <div><label htmlFor={k} className="mb-1 block text-sm font-semibold">{label}</label>
      <input id={k} type={numeric ? "number" : "tel"} inputMode={numeric ? "decimal" : "tel"} min={0} step="any" value={form[k]} onChange={(e) => set(k, e.target.value)} className={inputCls} /></div>
  );
  const note = (k: "codNote" | "bkashNote" | "nagadNote", label: string) => (
    <div className="sm:col-span-2"><label htmlFor={k} className="mb-1 block text-sm font-semibold">{label}</label>
      <textarea id={k} rows={2} maxLength={500} value={form[k]} onChange={(e) => set(k, e.target.value)} className={`${inputCls} h-auto py-2`} /></div>
  );
  const typePick = (k: "bkashType" | "nagadType") => (
    <div><span className="mb-1 block text-sm font-semibold">Account type</span><div className="flex gap-2">
      {(["personal", "merchant"] as AccountType[]).map((t) => <button key={t} type="button" onClick={() => set(k, t)} className={`min-h-11 flex-1 rounded-lg border px-3 text-sm font-semibold capitalize ${form[k] === t ? "border-primary bg-primary/10" : ""}`}>{t}</button>)}
    </div></div>
  );
  const card = (title: string, k: "codEnabled" | "bkashEnabled" | "nagadEnabled" | null, body: ReactNode) => (
    <div className="rounded-xl border bg-card p-5 shadow-sm">
      <div className="mb-4 flex items-center justify-between gap-3"><h2 className="font-bold">{title}</h2>
        {k && <label className="flex items-center gap-2 text-sm">{form[k] ? "On" : "Off"}<Switch checked={form[k]} onCheckedChange={(v) => set(k, v)} aria-label={`${title} on or off`} /></label>}</div>
      <div className={`grid gap-4 sm:grid-cols-2 ${k && !form[k] ? "opacity-60" : ""}`}>{body}</div>
    </div>
  );

  return (
    <form onSubmit={onSubmit} className="max-w-2xl min-w-0 space-y-6">
      <div><h1 className="text-2xl font-extrabold text-brand-deep">Payment methods</h1><p className="text-sm text-muted-foreground">Choose which payment methods shoppers see at checkout, and set delivery charges.</p></div>
      {card("Delivery charges (BDT)", null, <>{input("insideDhaka", "Inside Dhaka", true)}{input("outsideDhaka", "Outside Dhaka", true)}</>)}
      {card("Cash on Delivery", "codEnabled", note("codNote", "Note shown to shoppers"))}
      {card("bKash", "bkashEnabled", <>{typePick("bkashType")}{input("bkashNumber", "bKash number", false)}{input("bkashFeePercent", "Extra fee (%)", true)}{note("bkashNote", "Instructions")}</>)}
      {card("Nagad", "nagadEnabled", <>{typePick("nagadType")}{input("nagadNumber", "Nagad number", false)}{note("nagadNote", "Instructions")}</>)}
      <button type="submit" disabled={busy} className="min-h-11 rounded-full bg-gradient-brand px-6 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-60">{busy ? "Saving…" : "Save payment settings"}</button>
    </form>
  );
}
