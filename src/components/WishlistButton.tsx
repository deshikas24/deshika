import { Heart } from "lucide-react";
import { toast } from "sonner";
import { useNavigate } from "@tanstack/react-router";
import { useWishlist } from "@/lib/wishlist";
import { Button } from "./ui/button";

export function WishlistButton({ productId, variant = "icon", className = "" }: { productId: string; variant?: "icon" | "full"; className?: string }) {
  const w = useWishlist();
  const navigate = useNavigate();
  const on = w.has(productId);
  async function click(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    try {
      const added = await w.toggle(productId);
      if (added && w.isGuest) toast("Saved to your wishlist", { description: "Log in to keep it permanently.", action: { label: "Log in", onClick: () => navigate({ to: "/login" }) } });
      else toast.success(added ? "Saved to your wishlist" : "Removed from your wishlist");
    } catch (err) { toast.error(err instanceof Error ? err.message : "Something went wrong."); }
  }
  const label = on ? "Remove from wishlist" : "Add to wishlist";
  if (variant === "full") return <Button type="button" variant="outline" className={className} onClick={click} aria-pressed={on}><Heart className={on ? "fill-primary text-primary" : ""} />{on ? "Saved to Wishlist" : "Add to Wishlist"}</Button>;
  return <button type="button" onClick={click} aria-label={label} aria-pressed={on} title={label} className={`flex size-8 items-center justify-center rounded-full bg-card/90 text-foreground/80 shadow-sm backdrop-blur-sm transition-colors hover:bg-card hover:text-royal ${className}`}><Heart className={`size-4 ${on ? "fill-royal text-royal" : ""}`} /></button>;
}
