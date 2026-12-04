import Link from "next/link";
import type { Metadata } from "next";
import { kitGroups, lv, lvSorted, minPpm2 } from "@/lib/laine";
import { rayonByKey, rayonPicks } from "@/lib/rayons";
import { eur } from "@/lib/format";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { ProductCard } from "@/components/ProductCard";
import { PaletteTable } from "@/components/LvBlocks";
import { IconQuote } from "@/components/Icons";

export const metadata: Metadata = {
  title: "Espace pros : laine de verre à la palette et matériel de pose",
  description: "Tout pour vos chantiers sur une seule page : laine de verre à la palette au meilleur prix au m², pare-vapeur, ossature, plaques de plâtre, fixations et outillage. Livraison offerte.",
  alternates: { canonical: "/pros" },
};

export default function Pros() {
  const palettes = lvSorted(lv);
  const m2 = minPpm2(palettes);
  const kit = kitGroups();
  const fixation = rayonPicks(rayonByKey("fixation"));
  const outils = rayonPicks(rayonByKey("outillage"));
  const nav = [
    { id: "palettes", title: "Laine de verre à la palette" },
    ...kit.map((g) => ({ id: g.key, title: g.title })),
    ...(fixation.length ? [{ id: "fixations", title: "Fixations" }] : []),
    ...(outils.length ? [{ id: "outillage", title: "Outillage" }] : []),
  ];
  return (
    <div className="wrap page">
      <Breadcrumbs items={[{ name: "Espace pros" }]} />
      <header className="cat-head">
        <h1>Espace pros : tout pour vos chantiers</h1>
        <p className="cat-intro">
          La laine de verre à la palette{m2 != null ? <>, à partir de <b>{eur(m2)} le m²</b></> : null}, et tout le matériel de pose au même endroit :
          pare-vapeur, ossature, plaques de plâtre, fixations et outillage. Livraison offerte sur chantier.
        </p>
      </header>
      <nav className="sub-pills" aria-label="Rubriques">
        {nav.map((n) => <a key={n.id} href={`#${n.id}`} className="pill">{n.title}</a>)}
      </nav>

      <section id="palettes" className="section-tight" aria-labelledby="h-palettes">
        <div className="section-head">
          <div>
            <h2 id="h-palettes">Laine de verre à la palette</h2>
            <p className="section-sub">Prix au m² calculé à partir du prix de la palette et de la surface indiquée par le fabricant.</p>
          </div>
          <Link href="/contact?type=devis" className="btn btn-ghost btn-sm"><IconQuote size={18} /> Devis pour plusieurs palettes</Link>
        </div>
        <PaletteTable items={palettes} />
      </section>

      {kit.map((g) => (
        <section key={g.key} id={g.key} className="section-tight kit-sec" aria-labelledby={`h-${g.key}`}>
          <div className="section-head">
            <div>
              <h2 id={`h-${g.key}`}>{g.title}</h2>
              <p className="section-sub">{g.text}</p>
            </div>
          </div>
          <div className="grid grid-row">{g.items.map((p) => <ProductCard key={p.slug} p={p} />)}</div>
        </section>
      ))}

      {fixation.length > 0 && (
        <section id="fixations" className="section-tight kit-sec" aria-labelledby="h-fixations">
          <div className="section-head">
            <div>
              <h2 id="h-fixations">Fixations</h2>
              <p className="section-sub">Ossature, chevilles d'isolation et vis.</p>
            </div>
            <Link href="/fixation-ossature" className="btn btn-ghost btn-sm">Tout le rayon</Link>
          </div>
          <div className="grid grid-row">{fixation.map((p) => <ProductCard key={p.slug} p={p} />)}</div>
        </section>
      )}

      {outils.length > 0 && (
        <section id="outillage" className="section-tight kit-sec" aria-labelledby="h-outillage">
          <div className="section-head">
            <div>
              <h2 id="h-outillage">Outillage</h2>
              <p className="section-sub">Machines et outils de chantier.</p>
            </div>
            <Link href="/outillage" className="btn btn-ghost btn-sm">Tout le rayon</Link>
          </div>
          <div className="grid grid-row">{outils.map((p) => <ProductCard key={p.slug} p={p} />)}</div>
        </section>
      )}
    </div>
  );
}
