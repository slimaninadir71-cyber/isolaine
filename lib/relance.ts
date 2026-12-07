// Relance unique, le lendemain d'un paiement par carte refusé : un e-mail « coup de main », sans insister.
import { sbRows, sb } from "@/lib/supabase-admin";
import { sendClientMessage } from "@/lib/mail";
import { SITE } from "@/lib/site";

type Failed = { reference: string; created_at: string; email: string; phone: string | null; customer_name: string; total: number };
const eur = (n: number) => `${Number(n).toFixed(2).replace(".", ",")} €`;
const q = encodeURIComponent;

/** Commandes refusées depuis plus de 12 h (et moins de 45 jours), jamais relancées, dont le client n'a pas recommandé depuis (même e-mail) ni payé avec le même téléphone. Une relance par adresse e-mail. */
export async function relancePaiementsRefuses(max = 20): Promise<number> {
  const now = Date.now();
  const from = new Date(now - 45 * 24 * 3600e3).toISOString(), to = new Date(now - 12 * 3600e3).toISOString();
  const failed = await sbRows<Failed>(`orders?payment_status=eq.${q("refusé ou annulé")}&relance_at=is.null&total=gte.1&created_at=gte.${q(from)}&created_at=lte.${q(to)}&select=reference,created_at,email,phone,customer_name,total&order=created_at.desc&limit=100`);
  const seen = new Set<string>();
  let sent = 0;
  for (const o of failed) {
    const email = o.email.toLowerCase();
    if (seen.has(email) || sent >= max) continue;
    seen.add(email);
    // Le client a recommandé depuis (payé ou non) : pas de relance, il s'en occupe déjà.
    const later = await sbRows<{ reference: string }>(`orders?email=eq.${q(email)}&created_at=gt.${q(o.created_at)}&select=reference&limit=1`);
    const mark = () => sb(`orders?email=eq.${q(email)}&payment_status=eq.${q("refusé ou annulé")}&relance_at=is.null`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ relance_at: new Date().toISOString() }) });
    // Même client payé depuis avec une autre adresse e-mail (même téléphone) : pas de relance non plus.
    const tel = (o.phone || "").replace(/\D/g, "").slice(-9);
    const paidByPhone = tel.length === 9 ? await sbRows<{ reference: string }>(`orders?phone=like.*${q(tel)}&paid_at=not.is.null&created_at=gt.${q(o.created_at)}&select=reference&limit=1`) : [];
    if (later.length || paidByPhone.length) { await mark(); continue; }
    const prenom = (o.customer_name || "").trim().split(/\s+/)[0] || "";
    const date = new Date(o.created_at).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "long" });
    const r = await sendClientMessage({
      to: email,
      subject: `Votre commande ${SITE.name} n'a pas pu être finalisée`,
      message: [
        `Bonjour${prenom ? ` ${prenom}` : ""},`,
        `Le paiement de votre commande du ${date} (${eur(o.total)}, référence ${o.reference}) n'a pas pu aboutir. Pas d'inquiétude, rien n'a été débité.`,
        `Cela arrive assez souvent : la validation de sécurité de la banque (code SMS ou application) qui n'a pas eu le temps d'aboutir, ou le plafond de paiement de la carte pour les montants importants.`,
        `Si vous souhaitez toujours votre commande, vous pouvez la reprendre en un clic, vos articles seront remis dans votre panier :\n${SITE.url}/commande/merci?ref=${o.reference}`,
        `Vous préférez régler par virement ? Répondez simplement à cet e-mail, nous vous envoyons nos coordonnées bancaires. Nous préparons et expédions votre commande dès réception du paiement.`,
        `Si vous avez changé d'avis, aucun souci : vous n'avez rien à faire.`,
        `Bonne journée,\nL'équipe ${SITE.name}`,
      ].join("\n\n"),
      why: `Vous recevez cet e-mail car vous avez passé commande sur ${SITE.domain}.`,
    });
    if (r.ok) { await mark(); sent++; }
  }
  return sent;
}
