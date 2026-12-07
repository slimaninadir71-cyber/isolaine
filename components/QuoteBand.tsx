import Link from "next/link";
import { IconChevron } from "@/components/Icons";
import { PROMO_PCT } from "@/components/Promo";

/** Encart « devis gratuit » pour les chantiers : renvoie vers le formulaire de devis. */
export function QuoteBand({ context }: { context?: string }) {
  return (
    <aside className="quote-band" aria-label="Demander un devis">
      <div>
        <p className="quote-band-t"><b>Un chantier ? Devis gratuit sous 24 h ouvrées</b></p>
        <p className="quote-band-s">Envoyez votre liste{context ? ` (${context})` : ""} : nous la chiffrons ligne par ligne, au prix remisé de −{PROMO_PCT} %, livraison offerte.</p>
      </div>
      <Link href="/contact?type=devis" className="btn btn-primary quote-band-btn">Demander mon devis <IconChevron size={16} /></Link>
    </aside>
  );
}
