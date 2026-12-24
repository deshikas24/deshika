import { pageHead } from "@/lib/seo";
import { createFileRoute, Link, Outlet, redirect } from "@tanstack/react-router";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AdminSidebar } from "@/components/admin/AdminSidebar";
import { currentUserIsAdmin } from "@/lib/admin";
import { AdminOrderAlerts } from "@/components/admin/AdminOrderAlerts";
import { AdminGlobalSearch } from "@/components/admin/AdminGlobalSearch";

export const Route = createFileRoute("/admin")({ staticData: { sitemap: "exclude-subtree" },
  ssr: false,
  beforeLoad: async () => {
    if (!(await currentUserIsAdmin())) throw redirect({ to: "/admin/login" });
  },
  head: () => pageHead({ path: "/admin", title: "Admin area — Comfort Z", description: "Manage admin area for your Comfort Z store.", noindex: true }),
  component: AdminLayout,
});

function AdminLayout() {
  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full bg-background">
        <AdminSidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-border bg-card px-3 shadow-card sm:h-16 sm:px-5">
            <SidebarTrigger className="h-9 w-9 shrink-0 rounded-lg text-primary hover:bg-tint" aria-label="Open menu" />
            <AdminGlobalSearch />
            <div className="ml-auto flex shrink-0 items-center gap-2">
              <AdminOrderAlerts />
              <Link to="/" className="hidden rounded-full border border-border bg-background px-3.5 py-1.5 text-xs font-bold text-primary transition-colors hover:border-royal hover:bg-tint sm:inline-flex">View store →</Link>
            </div>
          </header>
          <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8"><Outlet /></main>
        </div>
      </div>
    </SidebarProvider>
  );
}
