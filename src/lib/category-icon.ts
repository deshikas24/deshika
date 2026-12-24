import { Baby, Footprints, Gem, Home, Laptop, Shirt, ShoppingBag, Smartphone, Sparkles, Utensils, Watch, Dumbbell, Scissors, type LucideIcon } from "lucide-react";

const RULES: [RegExp, LucideIcon][] = [
  [/watch|clock|ঘড়ি/i, Watch],
  [/shoe|sneaker|footwear|sandal|জুতা/i, Footprints],
  [/phone|mobile|gadget|electronic|ফোন/i, Smartphone],
  [/laptop|computer/i, Laptop],
  [/trim|groom|hair|shav|salon/i, Scissors],
  [/beauty|cosmetic|skin|care|makeup/i, Sparkles],
  [/jewel|ring|gem|ornament/i, Gem],
  [/kitchen|mug|cup|dining|cook|food/i, Utensils],
  [/home|living|decor|furniture|bed/i, Home],
  [/baby|kid|child|toy/i, Baby],
  [/sport|fitness|gym/i, Dumbbell],
  [/cloth|fashion|wear|shirt|hoodie|apparel|dress|পোশাক/i, Shirt],
];

/** Icon matching a category name (and slug); shopping bag when nothing matches. */
export function categoryIcon(name: string, slug = ""): LucideIcon {
  const text = `${name} ${slug}`;
  return RULES.find(([re]) => re.test(text))?.[1] ?? ShoppingBag;
}
