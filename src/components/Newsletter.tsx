import { useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Mail } from "lucide-react";
import { subscribeNewsletter } from "@/lib/catalog.functions";
import { Button } from "./ui/button";

export const isEmail = (v: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.trim()) && v.trim().length <= 254;

export function Newsletter() {
  const subscribe = useServerFn(subscribeNewsletter);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!isEmail(email)) return void toast.error("সঠিক ইমেইল লিখুন।");
    setBusy(true);
    try {
      const r = await subscribe({ data: { email: email.trim() } });
      if (!r.ok) throw new Error();
      setDone(true); setEmail("");
      toast.success("ধন্যবাদ! আপনি যুক্ত হয়েছেন।");
    } catch { toast.error("এখন যুক্ত করা যায়নি, আবার চেষ্টা করুন।"); }
    finally { setBusy(false); }
  }
  return (
    <section className="mx-auto max-w-7xl px-4 py-5 sm:px-6 sm:py-7">
      <div className="flex flex-col gap-5 rounded-2xl border bg-tint p-5 sm:p-7 md:flex-row md:items-center md:justify-between">
        <div className="max-w-md">
          <h2 className="font-bn text-lg font-bold text-primary sm:text-xl">আমাদের সাথে যুক্ত হোন</h2>
          <p className="mt-1 font-bn text-xs leading-6 text-muted-foreground sm:text-sm">নতুন পণ্য, বিশেষ অফার আর ডিসকাউন্টের খবর সবার আগে পেতে ইমেইল দিন।</p>
        </div>
        {done ? <p className="font-bn font-semibold text-success">✓ আপনি যুক্ত হয়েছেন — ধন্যবাদ!</p> : (
          <form onSubmit={submit} className="flex w-full flex-col gap-2 sm:flex-row md:max-w-md">
            <label className="flex flex-1 items-center gap-2 rounded-full border bg-card px-4 focus-within:border-royal">
              <Mail className="size-4 shrink-0 text-muted-foreground" />
              <span className="sr-only">Email address</span>
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className="h-10 w-full min-w-0 bg-transparent text-sm outline-none" />
            </label>
            <Button type="submit" disabled={busy} className="h-10 rounded-full px-6">{busy ? "…" : "Subscribe"}</Button>
          </form>
        )}
      </div>
    </section>
  );
}
