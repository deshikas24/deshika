import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { Heart, LogOut, Menu, Package, Search, ShoppingBag, User, X } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { LiveSearch } from "./LiveSearch";
import { useMounted } from "@/hooks/use-mounted";
import { useAuth } from "@/lib/auth";
import { useCart } from "@/lib/cart";
import { useWishlist } from "@/lib/wishlist";
import { catalogQuery, storefrontQuery } from "@/lib/catalog.queries";
import { categoryIcon } from "@/lib/category-icon";
import type { ShopSort } from "@/lib/shop-sort";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

type NavItem = { label: string; sort?: ShopSort; to: "/" | "/shop" };
const NAV: NavItem[] = [
  { label: "Home", to: "/" },
  { label: "Shop", to: "/shop" },
  { label: "Deals", to: "/shop", sort: "deals" },
];

function CountBadge({ n }: { n: number }) {
  if (n <= 0) return null;
  return (
    <span className="absolute -right-1.5 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold leading-none text-primary-foreground ring-2 ring-card">
      {n > 99 ? "99+" : n}
    </span>
  );
}

function ActionIcon({ icon, badge }: { icon: ReactNode; badge?: number }) {
  return (
    <span className="relative">{icon}<CountBadge n={badge ?? 0} /></span>
  );
}
const actionCls =
  "grid size-10 place-items-center rounded-full text-foreground transition-colors hover:bg-tint hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export function SiteHeader() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 24);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  const { user, signOut } = useAuth();
  const { count } = useCart();
  const { ids: savedIds } = useWishlist();
  const navigate = useNavigate();
  const { pathname, sort } = useRouterState({ select: (r) => ({ pathname: r.location.pathname, sort: (r.location.search as { sort?: string }).sort }) });
  // Settings and counters appear after the page loads so the server and browser render the same first view.
  const hydrated = useMounted();
  const settings = useQuery(storefrontQuery).data;
  const storefront = hydrated ? settings : undefined;
  const rawCategories = useQuery({ ...catalogQuery, enabled: hydrated }).data?.categories ?? [];
  const categories = hydrated
    ? rawCategories.filter((c) => c.is_active).sort((a, b) => a.sort_order - b.sort_order)
    : [];
  const saved = hydrated ? savedIds.length : 0;
  const cartCount = hydrated ? count : 0;
  const signedIn = hydrated && !!user;
  const isActive = (n: NavItem) => (n.to === "/" ? pathname === "/" : pathname === "/shop" && (sort ?? undefined) === n.sort);
  const logout = async () => { setMenuOpen(false); await signOut(); navigate({ to: "/login", replace: true }); };

  const logo = (
    <Link to="/" className="flex min-w-0 shrink-0 items-center" aria-label="Comfort Z home">
      {storefront?.logoUrl ? (
        <span className="flex items-center">
          <img src={storefront.logoUrl} alt="Comfort Z" className={`w-auto max-w-[150px] object-contain transition-[height] duration-200 ${scrolled ? "h-10 sm:h-11" : "h-11 sm:h-12"}`} />
        </span>
      ) : (
        <span className="font-display text-lg font-extrabold tracking-tight text-foreground sm:text-xl">Comfort<span className="text-primary">&nbsp;Z</span></span>
      )}
    </Link>
  );

  return (
    <>
      <header
        className={`sticky top-0 z-40 transition-shadow duration-200 ${
          scrolled ? "shadow-card" : "shadow-none"
        }`}
      >
        <div className="border-b border-border bg-card/95 text-foreground backdrop-blur-md">
          <div className="mx-auto flex h-14 max-w-7xl items-center gap-2.5 px-3 sm:h-16 sm:gap-4 sm:px-6">
          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger asChild>
              <button type="button" className={`${actionCls} -ml-1 md:hidden`} aria-label="Open menu"><Menu className="size-5" strokeWidth={1.75} /></button>
            </SheetTrigger>
            <SheetContent side="left" className="w-[86vw] max-w-sm overflow-y-auto p-0">
              <SheetHeader className="border-b px-5 py-4 text-left"><SheetTitle className="text-lg font-extrabold text-primary">Comfort Z</SheetTitle></SheetHeader>
              <nav aria-label="Mobile" className="px-3 py-3">
                <ul className="space-y-0.5">
                  {NAV.map((n) => (
                    <li key={n.label}>
                      <Link to={n.to} search={n.sort ? { sort: n.sort } : {}} onClick={() => setMenuOpen(false)}
                        className={`block rounded-lg px-3 py-2.5 text-sm font-medium ${isActive(n) ? "bg-tint text-primary font-semibold" : "text-foreground hover:bg-muted"}`}>
                        {n.label}
                      </Link>
                    </li>
                  ))}
                </ul>
                {categories.length > 0 && <>
                  <p className="mt-4 px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Categories</p>
                  <ul className="mt-1 space-y-0.5">
                    {categories.map((c) => { const Icon = categoryIcon(c.name, c.slug); return (
                      <li key={c.id}><Link to="/category/$slug" params={{ slug: c.slug }} onClick={() => setMenuOpen(false)} className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-foreground hover:bg-muted" activeProps={{ className: "!bg-tint !text-primary font-medium" }}>
                        <span className="grid size-7 place-items-center rounded-md bg-tint text-primary"><Icon className="size-3.5" /></span>{c.name}
                      </Link></li>
                    ); })}
                  </ul>
                </>}
                <div className="mt-4 border-t pt-3">
                  <Link to="/contact" onClick={() => setMenuOpen(false)} className="block rounded-lg px-3 py-2.5 text-sm font-medium text-foreground hover:bg-muted">Contact</Link>
                  {signedIn && <button type="button" onClick={logout} className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold text-destructive hover:bg-destructive/10"><LogOut className="size-4" />Logout</button>}
                </div>
              </nav>
            </SheetContent>
          </Sheet>

          {logo}

          <div className="hidden flex-1 justify-center px-2 md:flex">
            <LiveSearch className="w-full max-w-xl" />
          </div>

          <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button type="button" onClick={() => setSearchOpen((v) => !v)} className={`${actionCls} md:hidden`} aria-label={searchOpen ? "Close search" : "Search products"} aria-expanded={searchOpen}>
              {searchOpen ? <X className="size-5" strokeWidth={1.75} /> : <Search className="size-5" strokeWidth={1.75} />}
            </button>
            <Link to={signedIn ? "/account/wishlist" : "/login"} className={`${actionCls} hidden sm:grid`} aria-label={`Wishlist, ${saved} saved`}
              title={signedIn ? "My wishlist" : "Sign in to see your wishlist — your saved items are kept"}>
              <ActionIcon icon={<Heart className="size-[19px]" strokeWidth={1.75} />} badge={saved} />
            </Link>
            <Link to="/cart" className={actionCls} aria-label={`Cart, ${cartCount} items`}>
              <ActionIcon icon={<ShoppingBag className="size-[19px]" strokeWidth={1.75} />} badge={cartCount} />
            </Link>
            {signedIn ? (
              <DropdownMenu>
                <DropdownMenuTrigger className="hidden items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-bold text-primary-foreground shadow-sm transition-colors hover:bg-primary-hover active:bg-primary-active focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:inline-flex" aria-label="My account">
                  <User className="size-4" strokeWidth={2} />Account
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48 rounded-xl">
                  <DropdownMenuItem asChild><Link to="/account"><User />My account</Link></DropdownMenuItem>
                  <DropdownMenuItem asChild><Link to="/account/orders"><Package />My orders</Link></DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={logout} className="text-destructive focus:text-destructive"><LogOut />Logout</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Link to="/login" className="hidden items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-bold text-primary-foreground shadow-sm transition-colors hover:bg-primary-hover active:bg-primary-active focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:inline-flex">
                <User className="size-4" strokeWidth={2} />Login / Sign Up
              </Link>
            )}
          </div>
          </div>
        </div>

        {searchOpen && <div className="border-b bg-card px-3 py-2.5 sm:px-4 md:hidden"><LiveSearch onDone={() => setSearchOpen(false)} /></div>}

        {categories.length > 0 && (
          <nav aria-label="Top categories" className="border-b border-border bg-card/95 backdrop-blur-md">
            <div className="no-scrollbar mx-auto flex max-w-7xl items-center gap-2 overflow-x-auto px-3 py-2.5 sm:px-6">
              <Link to="/shop" search={{ sort: "best" }}
                className={`shrink-0 rounded-full border px-4 py-1.5 text-xs font-bold transition-colors sm:text-[13px] ${pathname === "/shop" && sort === "best" ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground hover:border-primary-border hover:bg-tint hover:text-primary"}`}>
                Popular
              </Link>
              {categories.map((c) => {
                const active = pathname === `/category/${c.slug}`;
                return (
                  <Link key={c.id} to="/category/$slug" params={{ slug: c.slug }}
                    className={`shrink-0 rounded-full border px-4 py-1.5 text-xs font-bold transition-colors sm:text-[13px] ${active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground hover:border-primary-border hover:bg-tint hover:text-primary"}`}>
                    {c.name}
                  </Link>
                );
              })}
            </div>
          </nav>
        )}
      </header>
    </>
  );
}
