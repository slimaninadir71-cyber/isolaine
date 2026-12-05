"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useCart, type CartItem } from "@/lib/cart";

export type RetryItem = Omit<CartItem, "key" | "qty"> & { qty: number };

/** Paiement refusé : remet les articles de la commande dans le panier (prix du catalogue actuel), puis ouvre le panier pour réessayer. */
export function RetryCart({ items }: { items: RetryItem[] }) {
  const { add, clear } = useCart();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  if (!items.length) return null;
  return (
    <button type="button" className="btn btn-primary" disabled={busy} onClick={() => {
      setBusy(true);
      clear();
      for (const { qty, ...i } of items) add(i, qty);
      router.push("/panier");
    }}>{busy ? "Un instant…" : "Remettre mes articles au panier et réessayer"}</button>
  );
}
