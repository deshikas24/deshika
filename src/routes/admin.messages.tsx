import { pageHead } from "@/lib/seo";
import { createFileRoute } from "@tanstack/react-router";
import { formatDateTime } from "@/lib/dates";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Mail, Phone, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase/client";

export const Route = createFileRoute("/admin/messages")({ staticData: { sitemap: false }, head: () => pageHead({ path: "/admin/messages", title: "Customer messages — Comfort Z Admin", description: "Manage customer messages for your Comfort Z store.", noindex: true }), component: MessagesAdmin });

function MessagesAdmin() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin", "messages"], queryFn: async () => {
    const { data, error } = await supabase.from("contact_messages").select("*").order("is_read").order("created_at", { ascending: false }).limit(500);
    if (error) throw error; return data;
  } });
  const refresh = () => qc.invalidateQueries({ queryKey: ["admin", "messages"] });
  const markRead = useMutation({ mutationFn: async (id: string) => { const { error } = await supabase.from("contact_messages").update({ is_read: true }).eq("id", id); if (error) throw error; }, onSuccess: refresh, onError: () => toast.error("Couldn't update the message.") });
  const remove = useMutation({ mutationFn: async (id: string) => { const { error } = await supabase.from("contact_messages").delete().eq("id", id); if (error) throw error; }, onSuccess: () => { toast.success("Message deleted"); refresh(); }, onError: () => toast.error("Couldn't delete the message.") });
  const unread = q.data?.filter((m) => !m.is_read).length ?? 0;
  return <div className="space-y-6">
    <div><h1 className="text-2xl font-extrabold text-brand-deep">Messages</h1><p className="text-sm text-muted-foreground">{unread ? `${unread} new message${unread > 1 ? "s" : ""}.` : "Messages from the Contact page appear here."}</p></div>
    {q.isLoading ? <p className="text-muted-foreground">Loading…</p> : q.isError ? <p className="text-destructive">Messages couldn't load.</p> : !q.data?.length ? <p className="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">No messages yet.</p> :
    <ul className="space-y-3">{q.data.map((m) => <li key={m.id} className={`rounded-xl border bg-card p-4 shadow-sm ${m.is_read ? "" : "border-primary"}`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1"><span className="font-semibold">{m.name}</span>
        <a href={`mailto:${m.email}`} className="inline-flex items-center gap-1 break-all text-sm text-muted-foreground hover:underline"><Mail className="h-3.5 w-3.5" />{m.email}</a>
        {m.phone && <a href={`tel:${m.phone}`} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:underline"><Phone className="h-3.5 w-3.5" />{m.phone}</a>}
        <span className="ml-auto text-xs text-muted-foreground">{formatDateTime(m.created_at)}</span></div>
      <p className="mt-2 whitespace-pre-line break-words text-sm">{m.message}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {!m.is_read && <button onClick={() => markRead.mutate(m.id)} className="inline-flex min-h-10 items-center gap-1 rounded-full bg-gradient-brand px-3 text-sm font-semibold text-primary-foreground"><Check className="h-4 w-4" />Mark as read</button>}
        <button onClick={() => { if (window.confirm("Delete this message?")) remove.mutate(m.id); }} className="inline-flex min-h-10 items-center gap-1 rounded-full border px-3 text-sm text-destructive hover:bg-destructive/10"><Trash2 className="h-4 w-4" />Delete</button>
      </div></li>)}</ul>}
  </div>;
}
