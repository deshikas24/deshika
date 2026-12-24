import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase/client";
import { requireUserId } from "@/lib/account";
import { canRequestReturn, returnReasonSchema, returnStatusStyles } from "@/lib/returns";

export function ReturnRequestBox({ orderId, orderStatus }: { orderId: string; orderStatus: string }) {
  const qc = useQueryClient();
  const key = ["account", "return", orderId];
  const q = useQuery({ queryKey: key, queryFn: async () => {
    const { data, error } = await supabase.from("return_requests").select("id, reason, status, created_at").eq("order_id", orderId).maybeSingle();
    if (error) throw error; return data;
  } });
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [err, setErr] = useState<string>();
  const send = useMutation({
    mutationFn: async () => {
      const r = returnReasonSchema.safeParse(reason);
      if (!r.success) throw new Error(r.error.issues[0]!.message);
      const uid = await requireUserId();
      const { error } = await supabase.from("return_requests").insert({ order_id: orderId, user_id: uid, reason: r.data });
      if (error) throw new Error(error.code === "23505" ? "You already sent a request for this order." : "Your request couldn't be sent. Please try again.");
    },
    onSuccess: () => { toast.success("Return request sent"); setOpen(false); qc.invalidateQueries({ queryKey: key }); },
    onError: (e: Error) => setErr(e.message),
  });

  if (q.isLoading) return null;
  if (q.data) return <div className="rounded-xl border bg-card p-4 text-sm shadow-sm">
    <div className="flex items-center justify-between gap-2"><h2 className="font-bold">Return / refund request</h2><span className={`rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${returnStatusStyles[q.data.status] ?? ""}`}>{q.data.status}</span></div>
    <p className="mt-2 whitespace-pre-line break-words text-muted-foreground">{q.data.reason}</p>
  </div>;
  if (!canRequestReturn(orderStatus, false)) return null;
  return <div className="rounded-xl border bg-card p-4 text-sm shadow-sm">
    {!open ? <button onClick={() => setOpen(true)} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border font-semibold hover:bg-muted"><RotateCcw className="h-4 w-4" />Request Return/Refund</button> :
    <form onSubmit={(e) => { e.preventDefault(); setErr(undefined); send.mutate(); }} className="space-y-3">
      <h2 className="font-bold">Why do you want to return this order?</h2>
      <textarea rows={4} value={reason} onChange={(e) => setReason(e.target.value)} className="w-full rounded-lg border border-input bg-background px-3 py-2 text-base outline-none focus:ring-2 focus:ring-ring sm:text-sm" />
      {err && <p className="text-xs text-destructive">{err}</p>}
      <div className="flex gap-2"><button disabled={send.isPending} className="min-h-11 flex-1 rounded-full bg-gradient-brand font-semibold text-primary-foreground disabled:opacity-60">{send.isPending ? "Sending…" : "Send request"}</button>
        <button type="button" onClick={() => setOpen(false)} className="min-h-11 rounded-full border px-4">Cancel</button></div>
    </form>}
  </div>;
}
