import { pageHead } from "@/lib/seo";
import { createFileRoute } from "@tanstack/react-router";
import { formatDate } from "@/lib/dates";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, EyeOff, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase/client";
import { Stars } from "@/components/ProductReviews";

export const Route = createFileRoute("/admin/reviews")({ staticData: { sitemap: false }, head: () => pageHead({ path: "/admin/reviews", title: "Product reviews — Comfort Z Admin", description: "Manage product reviews for your Comfort Z store.", noindex: true }), component: ReviewsAdmin });

type UnifiedReview = {
  id: string;
  kind: "product" | "landing";
  author_name: string;
  rating: number;
  comment: string;
  is_approved: boolean;
  created_at: string;
  sourceLabel: string;
};

function ReviewsAdmin() {
  const qc = useQueryClient();
  const reviews = useQuery({ queryKey: ["admin", "reviews"], queryFn: async () => {
    const [prodRes, landRes] = await Promise.all([
      supabase.from("reviews").select("id, author_name, rating, comment, is_approved, created_at, products(name)").order("is_approved").order("created_at", { ascending: false }).limit(500),
      supabase.from("landing_reviews").select("id, author_name, rating, comment, is_approved, created_at, landing_pages(title)").order("is_approved").order("created_at", { ascending: false }).limit(500),
    ]);
    if (prodRes.error) throw prodRes.error;
    if (landRes.error) throw landRes.error;
    const list: UnifiedReview[] = [
      ...(prodRes.data ?? []).map((r) => ({ id: r.id, kind: "product" as const, author_name: r.author_name, rating: r.rating, comment: r.comment, is_approved: r.is_approved, created_at: r.created_at, sourceLabel: `Product: ${r.products?.name ?? "deleted product"}` })),
      ...(landRes.data ?? []).map((r) => ({ id: r.id, kind: "landing" as const, author_name: r.author_name, rating: r.rating, comment: r.comment, is_approved: r.is_approved, created_at: r.created_at, sourceLabel: `Landing page: ${r.landing_pages?.title ?? "deleted page"}` })),
    ];
    return list.sort((a, b) => Number(a.is_approved) - Number(b.is_approved) || b.created_at.localeCompare(a.created_at));
  } });
  const done = async (msg: string) => { toast.success(msg); await Promise.all([qc.invalidateQueries({ queryKey: ["admin", "reviews"] }), qc.invalidateQueries({ queryKey: ["reviews"] }), qc.invalidateQueries({ queryKey: ["landing-reviews"] })]); };
  const setApproved = useMutation({
    mutationFn: async ({ id, kind, approved }: { id: string; kind: "product" | "landing"; approved: boolean }) => {
      const table = kind === "landing" ? "landing_reviews" : "reviews";
      const { error } = await supabase.from(table).update({ is_approved: approved }).eq("id", id);
      if (error) throw error;
      return approved;
    },
    onSuccess: (approved) => done(approved ? "Review approved" : "Review hidden"),
    onError: () => toast.error("The review couldn't be updated."),
  });
  const remove = useMutation({
    mutationFn: async ({ id, kind }: { id: string; kind: "product" | "landing" }) => {
      const table = kind === "landing" ? "landing_reviews" : "reviews";
      const { error } = await supabase.from(table).delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => done("Review deleted"),
    onError: () => toast.error("The review couldn't be deleted."),
  });
  const pending = reviews.data?.filter((r) => !r.is_approved).length ?? 0;
  return <div className="space-y-6">
    <div><h1 className="text-2xl font-extrabold text-brand-deep">Reviews</h1><p className="text-sm text-muted-foreground">{pending ? `${pending} waiting for approval.` : "New product and landing page reviews appear here before going live."}</p></div>
    {reviews.isLoading ? <p className="text-muted-foreground">Loading…</p> : reviews.isError ? <p className="text-destructive">Reviews couldn't load.</p> : !reviews.data?.length ? <p className="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">No reviews yet.</p> :
    <ul className="space-y-3">{reviews.data.map((r) => <li key={`${r.kind}-${r.id}`} className="rounded-xl border bg-card p-4 shadow-sm">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1"><Stars value={r.rating} /><span className="text-sm font-semibold">{r.author_name}</span><span className="text-xs text-muted-foreground">{r.sourceLabel} · {formatDate(r.created_at)}</span>
        <span className={`ml-auto rounded-full px-2 py-0.5 text-xs font-semibold ${r.is_approved ? "bg-primary/15 text-brand-deep" : "bg-muted text-muted-foreground"}`}>{r.is_approved ? "Approved" : "Pending"}</span></div>
      <p className="mt-2 whitespace-pre-line break-words text-sm text-muted-foreground">{r.comment}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {r.is_approved
          ? <button onClick={() => setApproved.mutate({ id: r.id, kind: r.kind, approved: false })} className="inline-flex min-h-10 items-center gap-1 rounded-full border px-3 text-sm hover:bg-muted"><EyeOff className="h-4 w-4" />Hide</button>
          : <button onClick={() => setApproved.mutate({ id: r.id, kind: r.kind, approved: true })} className="inline-flex min-h-10 items-center gap-1 rounded-full bg-gradient-brand px-3 text-sm font-semibold text-primary-foreground"><Check className="h-4 w-4" />Approve</button>}
        <button onClick={() => { if (window.confirm("Delete this review?")) remove.mutate({ id: r.id, kind: r.kind }); }} className="inline-flex min-h-10 items-center gap-1 rounded-full border px-3 text-sm text-destructive hover:bg-destructive/10"><Trash2 className="h-4 w-4" />Delete</button>
      </div>
    </li>)}</ul>}
  </div>;
}
