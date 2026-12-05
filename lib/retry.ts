import { getDetail, getProduct } from "@/lib/catalog";
import type { RetryItem } from "@/components/RetryCart";

/** Articles d'une commande, retrouvés dans le catalogue actuel (un article retiré du catalogue est ignoré). */
export function retryItems(lines: { slug?: string; option?: string; qty: number }[] = []): RetryItem[] {
  const out: RetryItem[] = [];
  for (const l of lines) {
    const p = l.slug ? getProduct(l.slug) : undefined;
    if (!p) continue;
    const v = getDetail(p.slug).variants.find((x) => (x.label === "Unité" ? "" : x.label) === (l.option || ""));
    if (!v) continue;
    out.push({ slug: p.slug, variantId: v.id, name: p.name, label: v.label, price: v.price, image: p.image, pickup: p.pickup, qty: Math.max(1, Math.min(999, Math.round(l.qty) || 1)) });
  }
  return out;
}
