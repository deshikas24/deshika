import { pageHead } from "@/lib/seo";
import { createFileRoute, Link, Outlet, redirect, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Heart, LayoutDashboard, LogOut, Package, UserCog } from "lucide-react";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase/client";

export const Route = createFileRoute("/account")({ staticData: { sitemap: "exclude-subtree" },
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/login" });
  },
  head: () => pageHead({ path: "/account", title: "Account area — Comfort Z", description: "View account area for your Comfort Z account.", noindex: true }),
  component: AccountLayout,
});

const links = [
  { to: "/account" as const, label: "Dashboard", icon: LayoutDashboard, exact: true },
  { to: "/account/orders" as const, label: "My Orders", icon: Package, exact: false },
  { to: "/account/wishlist" as const, label: "Wishlist", icon: Heart, exact: false },
  { to: "/account/profile" as const, label: "Profile Settings", icon: UserCog, exact: false },
];

function AccountLayout() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const { user, loading } = useAuth();
  // Signed out here or in another tab: leave the account area straight away.
  useEffect(() => { if (!loading && !user) navigate({ to: "/login", replace: true }); }, [loading, user, navigate]);
  async function logout() {
    setBusy(true);
    try {
      await qc.cancelQueries();
      qc.clear();
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      toast.success("You have been logged out.");
      navigate({ to: "/login", replace: true });
    } catch {
      toast.error("Couldn't log out. Please check your connection and try again.");
      setBusy(false);
    }
  }
  const cls = "flex min-h-12 min-w-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium leading-tight transition-colors hover:bg-muted";
  return (
    <div className="mx-auto grid w-full max-w-7xl grid-cols-1 gap-6 px-4 py-6 sm:py-8 md:grid-cols-[220px_minmax(0,1fr)]">
      <aside className="md:sticky md:top-24 md:self-start">
        <nav aria-label="Account" className="grid grid-cols-2 gap-1.5 rounded-xl border bg-card p-2 shadow-sm md:flex md:flex-col">
          {links.map((l) => (
            <Link key={l.to} to={l.to} activeOptions={{ exact: l.exact }} className={cls} activeProps={{ className: "bg-primary/15 font-bold text-brand-deep ring-1 ring-primary/40", "aria-current": "page" }}>
              <l.icon className="size-4 shrink-0" /><span className="min-w-0 break-words">{l.label}</span>
            </Link>
          ))}
          <button type="button" onClick={logout} disabled={busy} className={`${cls} col-span-2 mt-1 min-h-11 justify-center border-t pt-3 text-destructive hover:bg-destructive/10 disabled:opacity-60 md:justify-start`}>
            <LogOut className="size-4" />{busy ? "Logging out…" : "Logout"}
          </button>
        </nav>
      </aside>
      <section className="min-w-0"><Outlet /></section>
    </div>
  );
}
