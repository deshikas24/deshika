import { pageHead } from "@/lib/seo";
import { createFileRoute } from "@tanstack/react-router";
import { formatDateTime } from "@/lib/dates";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { couponStatus, validateCoupon, type CouponForm } from "@/lib/coupons";
import { formatBDT } from "@/lib/catalog";
import { inputCls } from "@/components/AuthCard";

export const Route = createFileRoute("/admin/coupons")({ staticData: { sitemap: false }, head: () => pageHead({ path: "/admin/coupons", title: "Coupons — Comfort Z Admin", description: "Manage coupons for your Comfort Z store.", noindex: true }), component: CouponsPage });

const empty: CouponForm = { code: "", discountType: "percentage", discountValue: "", minOrder: "", expiresAt: "" };
const statusCls = { Active: "bg-success/10 text-success", Inactive: "bg-muted text-muted-foreground", Expired: "bg-destructive/10 text-destructive" } as const;

function CouponsPage() {
  const qc = useQueryClient();
  const { data: coupons, isLoading, error } = useQuery({
    queryKey: ["admin-coupons"],
    queryFn: async () => {
      const { data, error } = await supabase.from("coupons").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
  const [form, setForm] = useState<CouponForm>(empty);
  const [busy, setBusy] = useState(false);
  const refresh = () => qc.invalidateQueries({ queryKey: ["admin-coupons"] });

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const v = validateCoupon(form);
    if (!v.ok) return void toast.error(v.error);
    setBusy(true);
    const { error } = await supabase.from("coupons").insert(v.value);
    setBusy(false);
    if (error) return void toast.error(error.code === "23505" ? "A coupon with this code already exists." : "Couldn't save the coupon.");
    toast.success(`Coupon ${v.value.code} added.`);
    setForm(empty);
    void refresh();
  }
  async function toggle(id: string, is_active: boolean) {
    const { error } = await supabase.from("coupons").update({ is_active }).eq("id", id);
    if (error) return void toast.error("Couldn't update the coupon.");
    void refresh();
  }
  async function remove(id: string, code: string) {
    if (!window.confirm(`Delete coupon ${code}?`)) return;
    const { error } = await supabase.from("coupons").delete().eq("id", id);
    if (error) return void toast.error("Couldn't delete the coupon.");
    toast.success("Coupon deleted.");
    void refresh();
  }
  const set = (k: keyof CouponForm) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const label = (id: string, text: string) => <label htmlFor={id} className="mb-1 block text-sm font-semibold">{text}</label>;

  return (
    <div className="max-w-5xl space-y-6">
      <div><h1 className="text-2xl font-extrabold text-brand-deep">Coupons</h1><p className="text-sm text-muted-foreground">Discount codes shoppers can apply at checkout.</p></div>
      <form onSubmit={onSubmit} className="rounded-xl border bg-card p-5 shadow-sm">
        <h2 className="mb-4 font-bold">Add a coupon</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div>{label("code", "Code")}<input id="code" value={form.code} onChange={set("code")} maxLength={30} placeholder="EID10" className={`${inputCls} uppercase`} /></div>
          <div>{label("type", "Type")}<select id="type" value={form.discountType} onChange={set("discountType")} className={inputCls}><option value="percentage">Percentage (%)</option><option value="fixed">Fixed (BDT)</option></select></div>
          <div>{label("value", form.discountType === "percentage" ? "Value (%)" : "Value (BDT)")}<input id="value" type="number" min={0} step="0.01" value={form.discountValue} onChange={set("discountValue")} className={inputCls} /></div>
          <div>{label("min", "Min order (BDT)")}<input id="min" type="number" min={0} step="0.01" value={form.minOrder} onChange={set("minOrder")} placeholder="Optional" className={inputCls} /></div>
          <div>{label("exp", "Expiry")}<input id="exp" type="datetime-local" value={form.expiresAt} onChange={set("expiresAt")} className={inputCls} /></div>
        </div>
        <button type="submit" disabled={busy} className="mt-5 rounded-full bg-gradient-brand px-6 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-60">{busy ? "Saving…" : "Add coupon"}</button>
      </form>
      <div className="overflow-x-auto rounded-xl border bg-card shadow-sm">
        <table className="w-full text-sm">
          <thead className="border-b bg-muted/40 text-left text-xs uppercase text-muted-foreground"><tr><th className="p-3">Code</th><th className="p-3">Discount</th><th className="p-3">Min order</th><th className="p-3">Expires</th><th className="p-3">Status</th><th className="p-3 text-right">Actions</th></tr></thead>
          <tbody>
            {isLoading && <tr><td colSpan={6} className="p-6 text-center text-muted-foreground">Loading…</td></tr>}
            {error && <tr><td colSpan={6} className="p-6 text-center text-destructive">Couldn't load coupons.</td></tr>}
            {coupons?.length === 0 && <tr><td colSpan={6} className="p-6 text-center text-muted-foreground">No coupons yet.</td></tr>}
            {coupons?.map((c) => {
              const status = couponStatus(c);
              return (
                <tr key={c.id} className="border-b last:border-0">
                  <td className="p-3 font-mono font-semibold">{c.code}</td>
                  <td className="p-3">{c.discount_type === "percentage" ? `${Number(c.discount_value)}%` : formatBDT(Number(c.discount_value))}</td>
                  <td className="p-3">{c.min_order_amount != null ? formatBDT(Number(c.min_order_amount)) : "—"}</td>
                  <td className="p-3">{c.expires_at ? formatDateTime(c.expires_at) : "Never"}</td>
                  <td className="p-3"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusCls[status]}`}>{status}</span></td>
                  <td className="p-3 text-right whitespace-nowrap">
                    <button type="button" onClick={() => toggle(c.id, !c.is_active)} className="mr-3 text-xs font-semibold underline">{c.is_active ? "Deactivate" : "Activate"}</button>
                    <button type="button" onClick={() => remove(c.id, c.code)} aria-label={`Delete ${c.code}`} className="inline-flex items-center gap-1 text-xs font-semibold text-destructive"><Trash2 className="h-4 w-4" />Delete</button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
