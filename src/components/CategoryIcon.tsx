import {
  Briefcase, Car, ChefHat, Disc, Globe, Hammer, Languages, Music, Package, Plane, Plug, Scale,
  Scissors, ShoppingBasket, Sparkles, SprayCan, Store, Truck, Utensils, Wrench, type LucideIcon,
} from "lucide-react";

const icons: Record<string, LucideIcon> = {
  utensils: Utensils, "shopping-basket": ShoppingBasket, package: Package, scissors: Scissors,
  sparkles: Sparkles, wrench: Wrench, plug: Plug, car: Car, hammer: Hammer, "spray-can": SprayCan,
  truck: Truck, briefcase: Briefcase, scale: Scale, languages: Languages, plane: Plane, music: Music,
  disc: Disc, "chef-hat": ChefHat, globe: Globe, store: Store,
};

export function CategoryIcon({ name, className = "h-5 w-5" }: { name: string | null; className?: string }) {
  const Icon = (name && icons[name]) || Store;
  return <Icon className={className} aria-hidden="true" />;
}
