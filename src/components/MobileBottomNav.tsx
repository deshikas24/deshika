import { Link, useRouterState } from "@tanstack/react-router";
import { Home, LayoutGrid, ShoppingBag, User } from "lucide-react";
import { useCart } from "@/lib/cart";
import { useAuth } from "@/lib/auth";
import { useMounted } from "@/hooks/use-mounted";

/** Customer-only bottom bar for phones. Hidden on desktop, admin and checkout. */
export function MobileBottomNav() {
  const path = useRouterState({ select: (r) => r.location.pathname });
  const { count } = useCart();
  const { user } = useAuth();
  const mounted = useMounted();
  const signedIn = mounted && !!user;
  const shown = mounted ? count : 0;
  const isActive = (to: string, exact = false) =>
    exact ? path === to : path === to || path.startsWith(to + "/");
  const items = [
    { label: "Home", to: "/" as const, icon: Home, active: isActive("/", true) },
    { label: "Categories", to: "/shop" as const, icon: LayoutGrid, active: isActive("/shop") || path.startsWith("/category/") || path.startsWith("/product/") },
    { label: "Cart", to: "/cart" as const, icon: ShoppingBag, active: isActive("/cart"), badge: shown },
    { label: "Account", to: (signedIn ? "/account" : "/login") as "/account" | "/login", icon: User, active: path.startsWith("/account") || path === "/login" || path === "/register" },
  ];
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 border-t bg-card pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_20px_-12px_rgb(15_23_42/0.15)] backdrop-blur-xl md:hidden">
      <ul className="mx-auto grid max-w-md grid-cols-4">
        {items.map((it) => (
          <li key={it.label}>
            <Link to={it.to} aria-current={it.active ? "page" : undefined}
              className={`relative flex h-14 flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors ${it.active ? "text-primary" : "text-muted-foreground hover:text-foreground"}`}>
              {it.active && <span className="absolute inset-x-6 top-0 h-0.5 rounded-full bg-primary" />}
              <span className="relative">
                <it.icon className="size-[19px]" strokeWidth={it.active ? 2.25 : 1.75} />
                {!!it.badge && <span className="absolute -right-2.5 -top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground ring-2 ring-card">{it.badge > 99 ? "99+" : it.badge}</span>}
              </span>
              {it.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
