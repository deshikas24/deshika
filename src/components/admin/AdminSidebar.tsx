import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { Activity, LayoutDashboard, LogOut, Package, Palette, Settings, ShoppingBag, Ticket, Truck, BarChart3, Search, Star, FileText, Megaphone, ShoppingCart, X, Mail, RotateCcw, LayoutTemplate, Home, Tags, Headset } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { storefrontQuery } from "@/lib/catalog.queries";
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarGroupLabel,
  SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar,
} from "@/components/ui/sidebar";
import { supabase } from "@/lib/supabase/client";

const groups = [
  { label: "Overview", items: [
    { title: "Dashboard", url: "/admin", icon: LayoutDashboard, exact: true },
  ] },
  { label: "Sales", items: [
    { title: "Orders", url: "/admin/orders", icon: ShoppingBag, exact: false },
    { title: "Abandoned Carts", url: "/admin/abandoned-carts", icon: ShoppingCart, exact: false },
    { title: "Returns", url: "/admin/returns", icon: RotateCcw, exact: false },
    { title: "Coupons", url: "/admin/coupons", icon: Ticket, exact: false },
  ] },
  { label: "Catalog", items: [
    { title: "Products", url: "/admin/products", icon: Package, exact: false },
    { title: "Categories", url: "/admin/categories", icon: Tags, exact: false },
    { title: "Reviews", url: "/admin/reviews", icon: Star, exact: false },
  ] },
  { label: "Customers", items: [
    { title: "Messages", url: "/admin/messages", icon: Mail, exact: false },
    { title: "Support Contacts", url: "/admin/support", icon: Headset, exact: false },
  ] },
  { label: "Storefront", items: [
    { title: "Homepage", url: "/admin/homepage", icon: Home, exact: false },
    { title: "Landing Pages", url: "/admin/landing-pages", icon: LayoutTemplate, exact: false },
    { title: "Pages", url: "/admin/pages", icon: FileText, exact: false },
    { title: "Promo Popup", url: "/admin/promo", icon: Megaphone, exact: false },
    { title: "Appearance", url: "/admin/appearance", icon: Palette, exact: false },
  ] },
  { label: "Settings", items: [
    { title: "Payment Methods", url: "/admin/shipping", icon: Truck, exact: false },
    { title: "Tracking", url: "/admin/tracking", icon: BarChart3, exact: true },
    { title: "Tracking check", url: "/admin/tracking-check", icon: Activity, exact: false },
    { title: "SEO", url: "/admin/seo", icon: Search, exact: false },
    { title: "Settings", url: "/admin/settings", icon: Settings, exact: false },
  ] },
] as const;

export function AdminSidebar() {
  const { state, isMobile, openMobile, setOpenMobile } = useSidebar();
  const collapsed = state === "collapsed" && !isMobile;
  const path = useRouterState({ select: (r) => r.location.pathname });
  useEffect(() => { if (isMobile) setOpenMobile(false); }, [path, isMobile, setOpenMobile]);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [busy, setBusy] = useState(false);
  const logoUrl = useQuery(storefrontQuery).data?.logoUrl;
  async function signOut() {
    setBusy(true);
    await queryClient.cancelQueries();
    queryClient.clear();
    const { error } = await supabase.auth.signOut();
    if (error) { setBusy(false); toast.error("Couldn't log out. Please try again."); return; }
    navigate({ to: "/admin/login", replace: true });
  }

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="border-b border-sidebar-border">
        <div className="flex items-center gap-2.5 px-2 py-2">
          {logoUrl && !collapsed ? (
            <div className="min-w-0 leading-tight">
              <span className="inline-flex rounded-lg bg-card px-2 py-1"><img src={logoUrl} alt="Comfort Z" className="h-7 max-w-[130px] object-contain" /></span>
              <p className="mt-1 text-[11px] font-semibold uppercase tracking-wider text-sidebar-foreground/70">Admin Panel</p>
            </div>
          ) : (
            <>
              <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-sidebar-primary text-xs font-extrabold text-sidebar-primary-foreground">CZ</div>
              {!collapsed && <div className="leading-tight"><p className="font-extrabold text-sidebar-foreground">Comfort Z</p><p className="text-[11px] text-sidebar-foreground/70">Admin Panel</p></div>}
            </>
          )}
          {isMobile && openMobile && (
            <button type="button" onClick={() => setOpenMobile(false)} aria-label="Close menu" className="ml-auto grid h-10 w-10 shrink-0 place-items-center rounded-md text-sidebar-foreground hover:bg-sidebar-accent">
              <X className="h-5 w-5" />
            </button>
          )}
        </div>
      </SidebarHeader>
      <SidebarContent>
        {groups.map((g) => (
          <SidebarGroup key={g.label} className="py-1">
            <SidebarGroupLabel className="text-[10px] font-bold uppercase tracking-wider text-sidebar-foreground/60">{g.label}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {g.items.map((item) => {
                  const active = item.exact ? path === item.url || path === item.url + "/" : path.startsWith(item.url);
                  return (
                    <SidebarMenuItem key={item.title}>
                      <SidebarMenuButton asChild isActive={active} tooltip={item.title} className="h-10 font-medium text-sidebar-foreground/85 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground data-[active=true]:bg-sidebar-primary data-[active=true]:font-bold data-[active=true]:text-sidebar-primary-foreground md:h-9">
                        <Link to={item.url} onClick={() => isMobile && setOpenMobile(false)}><item.icon className="h-4 w-4 shrink-0" strokeWidth={1.75} /><span className="truncate">{item.title}</span></Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>
      <SidebarFooter className="border-t border-sidebar-border">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={signOut} disabled={busy} tooltip="Logout" className="h-10 border border-sidebar-border/80 bg-sidebar-accent/40 font-semibold text-sidebar-foreground hover:bg-destructive hover:text-destructive-foreground"><LogOut className="h-4 w-4 shrink-0" />{!collapsed && <span>{busy ? "Logging out…" : "Logout"}</span>}</SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
