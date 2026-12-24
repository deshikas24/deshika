import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { toast } from "sonner";
import { CheckCircle2 } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { catalogHead } from "@/lib/catalog";

export const contactSchema = z.object({
  name: z.string().trim().min(1, "Please enter your name").max(100),
  email: z.string().trim().email("Please enter a valid email").max(255),
  phone: z.string().trim().max(30).regex(/^[0-9+\-\s]*$/, "Phone can only contain numbers"),
  message: z.string().trim().min(1, "Please write a message").max(2000, "Message is too long (2000 characters max)"),
});

export const Route = createFileRoute("/contact")({ staticData: { sitemap: true },
  head: () => catalogHead("/contact", "Contact us", "Questions about an order or a product? Send Comfort Z a message."),
  component: ContactPage,
});

const field = "w-full rounded-lg border border-input bg-background px-3 py-2.5 text-base outline-none focus:ring-2 focus:ring-ring sm:text-sm";

function ContactPage() {
  const [form, setForm] = useState({ name: "", email: "", phone: "", message: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const r = contactSchema.safeParse(form);
    if (!r.success) { setErrors(Object.fromEntries(r.error.issues.map((i) => [String(i.path[0]), i.message]))); return; }
    setErrors({}); setBusy(true);
    const { error } = await supabase.from("contact_messages").insert({ ...r.data, phone: r.data.phone || null });
    setBusy(false);
    if (error) { toast.error("Your message couldn't be sent. Please try again."); return; }
    setSent(true);
  }

  return <section className="mx-auto max-w-xl px-4 py-10 sm:py-14">
    <h1 className="text-3xl font-bold text-brand-deep">Contact us</h1>
    <p className="mt-2 text-sm text-muted-foreground">Send us a message and we'll get back to you soon.</p>
    {sent ? <div className="mt-8 rounded-xl border bg-card p-6 text-center shadow-sm"><CheckCircle2 className="mx-auto h-10 w-10 text-primary" /><p className="mt-3 font-semibold">Thank you! Your message has been sent.</p>
      <button onClick={() => { setSent(false); setForm({ name: "", email: "", phone: "", message: "" }); }} className="mt-4 text-sm underline">Send another message</button></div> :
    <form onSubmit={submit} noValidate className="mt-8 space-y-4 rounded-xl border bg-card p-5 shadow-sm">
      {([["name", "Name", "text"], ["email", "Email", "email"], ["phone", "Phone (optional)", "tel"]] as const).map(([k, label, type]) => <label key={k} className="block text-sm font-medium">{label}
        <input type={type} value={form[k]} onChange={set(k)} className={`${field} mt-1`} />{errors[k] && <span className="mt-1 block text-xs text-destructive">{errors[k]}</span>}</label>)}
      <label className="block text-sm font-medium">Message<textarea rows={5} value={form.message} onChange={set("message")} className={`${field} mt-1`} />{errors['message'] && <span className="mt-1 block text-xs text-destructive">{errors['message']}</span>}</label>
      <button disabled={busy} className="min-h-11 w-full rounded-full bg-gradient-brand font-semibold text-primary-foreground disabled:opacity-60">{busy ? "Sending…" : "Send message"}</button>
    </form>}
  </section>;
}
