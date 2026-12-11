import { NextResponse, after } from "next/server";
import { SITE } from "@/lib/site";
import { checkPendingPayments } from "@/lib/pending";
import { randomBytes } from "node:crypto";
import { getDetail, getProduct } from "@/lib/catalog";
import { clean, insertRow, isEmail } from "@/lib/supabase-rest";
import { cawlEnabled } from "@/lib/cawl";
import { adminConfigured, checkPromo } from "@/lib/supabase-admin";
import { discountOf, normCode } from "@/lib/promo";
import { notifyTeam, promoLine } from "@/lib/mail";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });

function reference() {
  const d = new Date();
  const ymd = `${String(d.getUTCFullYear()).slice(2)}${String(d.getUTCMonth() + 1).padStart(2, "0")}${String(d.getUTCDate()).padStart(2, "0")}`;
  const rnd = Array.from(randomBytes(5), (b) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[b % 32]).join("");
  return `ISO-${ymd}-${rnd}`;
}

/** Enregistre une commande. Les prix et libellés sont recalculés ici à partir du catalogue (jamais ceux du navigateur). */
export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return bad("Requête invalide."); }
  if (clean(body.website, 200)) return NextResponse.json({ reference: reference() }); // robot : on ignore sans le signaler

  const name = clean(body.name, 120), email = clean(body.email, 200).toLowerCase(), phone = clean(body.phone, 30);
  const mode = "livraison"; // la boutique ne propose que la livraison
  const address = clean(body.address, 250), postal = clean(body.postal, 12), city = clean(body.city, 120);
  const country = body.country === "Belgique" ? "Belgique" : "France";
  if (name.length < 2) return bad("Indiquez votre nom.");
  if (!isEmail(email)) return bad("Indiquez une adresse e-mail valide.");
  if (phone.replace(/\D/g, "").length < 6) return bad("Indiquez un numéro de téléphone valide.");
  if (mode === "livraison" && (!address || !/^\d{4,5}$/.test(postal) || !city)) return bad("Indiquez une adresse de livraison complète.");
  // Adresse de facturation différente de la livraison (facultative, cochée par le client)
  const b = body.billing && typeof body.billing === "object" ? (body.billing as Record<string, unknown>) : null;
  const billing = b ? {
    name: clean(b.name, 120), company: clean(b.company, 120) || undefined, address: clean(b.address, 250), postal: clean(b.postal, 12), city: clean(b.city, 120),
    country: (b.country === "Belgique" ? "Belgique" : "France") as "France" | "Belgique",
  } : null;
  if (billing && (billing.name.length < 2 || !billing.address || !/^\d{4,5}$/.test(billing.postal) || !billing.city)) return bad("Indiquez une adresse de facturation complète.");

  const raw = Array.isArray(body.items) ? body.items.slice(0, 200) : [];
  const items: { slug: string; name: string; option: string; sku: string; qty: number; unit_price: number; total: number }[] = [];
  for (const it of raw as Record<string, unknown>[]) {
    const slug = clean(it?.slug, 200), variantId = clean(it?.variantId, 40);
    const qty = Math.max(1, Math.min(999, Math.round(Number(it?.qty)) || 1));
    const p = getProduct(slug);
    const v = p ? getDetail(slug).variants.find((x) => x.id === variantId) : undefined;
    if (!p || !v) return bad("Un article du panier n'est plus disponible. Retirez-le puis réessayez.", 409);
    items.push({ slug, name: p.name, option: v.label === "Unité" ? "" : v.label, sku: v.sku || p.sku, qty, unit_price: v.price, total: Math.round(v.price * qty * 100) / 100 });
  }
  if (!items.length) return bad("Votre panier est vide.");
  const subtotal = Math.round(items.reduce((n, i) => n + i.total, 0) * 100) / 100;

  // Code promo : vérifié ici pour l'e-mail de la commande (jamais d'après le navigateur) ; il n'est marqué utilisé qu'au paiement.
  const promo = normCode(body.promo);
  let discount = 0;
  if (promo) {
    if (!adminConfigured()) return bad("Les codes promo sont momentanément indisponibles. Retirez le code pour commander.", 400);
    try {
      const c = await checkPromo(promo, email);
      if (!c.ok) return bad(`${c.error} Retirez le code pour commander.`, 400);
      discount = discountOf(subtotal, c.pct);
    } catch { return bad("Le code promo n'a pas pu être vérifié. Réessayez dans un instant.", 502); }
  }
  const total = Math.round((subtotal - discount) * 100) / 100;

  const ref = reference();
  // Paiement par carte : seulement si CAWL et la clé de confirmation sont configurés ; sinon la commande suit le parcours habituel (confirmation puis règlement).
  const card = !SITE.cardPaused && body.pay === "card" && cawlEnabled() && adminConfigured();
  try {
    await insertRow("orders", {
      reference: ref, status: "nouvelle", customer_name: name, company: clean(body.company, 120) || null, email, phone,
      address: mode === "livraison" ? address : null, postal_code: mode === "livraison" ? postal : null, city: mode === "livraison" ? city : null,
      country, delivery_mode: mode, payment_method: card ? "carte" : SITE.cardPaused ? "virement" : "sur confirmation", payment_status: card ? "en attente" : "aucun", notes: clean(body.notes, 2000) || null, items, subtotal, shipping: 0, discount, promo_code: discount > 0 ? promo : null, total,
      ...(billing ? { billing } : {}),
    });
  } catch (e) {
    console.error("commande", (e as Error).message);
    return bad("La commande n'a pas pu être enregistrée. Réessayez dans un instant ou contactez-nous.", 502);
  }
  const mailLines: [string, string][] = [
    ["Référence", ref], ["Client", `${name}${clean(body.company, 120) ? ` (${clean(body.company, 120)})` : ""}`], ["E-mail", email], ["Téléphone", phone],
    ["Réception", mode === "livraison" ? `Livraison : ${address}, ${postal} ${city}, ${country}` : "Retrait en magasin"],
    ...(billing ? [["Facturation", `${billing.name}${billing.company ? ` (${billing.company})` : ""}, ${billing.address}, ${billing.postal} ${billing.city}, ${billing.country}`] as [string, string]] : []),
    ["Articles", items.map((i) => `${i.qty} × ${i.name}${i.option ? ` (${i.option})` : ""} : ${i.total.toFixed(2)} €`).join("\n")],
    ...promoLine({ discount, promo_code: discount > 0 ? promo : null }),
    ["Total", `${total.toFixed(2)} € (livraison offerte)`],
    ["Paiement", card ? "Par carte, EN ATTENTE : ne pas préparer avant le message « Paiement reçu »" : SITE.cardPaused ? "Par virement : envoyer les coordonnées bancaires au client" : "À convenir avec le client après confirmation"],
  ];
  if (clean(body.notes, 2000)) mailLines.push(["Précisions", clean(body.notes, 2000)]);
  await notifyTeam(`Nouvelle commande ${ref} – ${total.toFixed(2)} €`, mailLines, email);

  after(() => checkPendingPayments().catch((e) => console.error("pending", (e as Error).message)));

  // Carte : le paiement est lancé ensuite par /api/cawl/pay (montant relu sur la commande enregistrée).
  if (card) return NextResponse.json({ reference: ref, card: true });
  return NextResponse.json({ reference: ref });
}
