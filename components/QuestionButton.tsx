"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

/** Bouton flottant « Poser une question » : le client écrit, puis suit la conversation sur une page privée. */
export default function QuestionButton() {
  const path = usePathname() || "/";
  const [open, setOpen] = useState(false);
  const [mine, setMine] = useState("");
  const [f, setF] = useState({ name: "", email: "", message: "", website: "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState("");
  useEffect(() => { try { setMine(localStorage.getItem("isolaine-question") || ""); } catch { /* stockage indisponible */ } }, [open]);
  // Petite animation, une fois par page : quand le client descend, la bulle grossit, affiche « Posez-nous une question », puis reprend sa taille.
  const [peek, setPeek] = useState(false);
  const shown = useRef(false);
  useEffect(() => {
    shown.current = false; setPeek(false);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onScroll = () => {
      if (shown.current || window.scrollY < 300) return;
      shown.current = true; setPeek(true);
      timer = setTimeout(() => setPeek(false), 3500);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); if (timer) clearTimeout(timer); };
  }, [path]);
  if (path.startsWith("/admin") || path.startsWith("/question/")) return null;
  const send = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr("");
    try {
      const r = await fetch("/api/question", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...f, page: path }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || "Votre question n'a pas pu être envoyée.");
      if (j.token) { try { localStorage.setItem("isolaine-question", j.token); } catch { /* stockage indisponible */ } setDone(j.token); }
      setF({ name: "", email: "", message: "", website: "" });
    } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  };
  return (
    <>
      <button type="button" className={`q-fab${peek && !open ? " peek" : ""}`} aria-label="Posez-nous une question" aria-expanded={open} aria-controls="q-panel" onClick={() => { setOpen(!open); setDone(""); setErr(""); }}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.8A8 8 0 1 1 21 12Z" /><path d="M9.5 9.5a2.5 2.5 0 1 1 3.3 2.4c-.5.2-.8.6-.8 1.1v.5M12 16.5h.01" /></svg>
        <span aria-hidden="true">Posez-nous une question</span>
      </button>
      {open && (
        <div id="q-panel" className="q-panel" role="dialog" aria-label="Poser une question">
          <div className="q-head"><b>Une question ? On vous répond.</b><button type="button" className="q-x" aria-label="Fermer" onClick={() => setOpen(false)}>×</button></div>
          {done ? (
            <div className="q-done">
              <p><b>Votre question est envoyée.</b></p>
              <p>Nous vous répondons au plus vite. Vous recevrez un e-mail dès que la réponse sera en ligne, avec le lien de votre conversation. Pensez à regarder aussi dans vos spams et dans l'onglet « Promotions ».</p>
              <Link className="btn btn-primary" href={`/question/${done}`} onClick={() => setOpen(false)}>Voir ma conversation</Link>
            </div>
          ) : (
            <form className="form q-form" onSubmit={send}>
              {mine && <Link className="q-mine" href={`/question/${mine}`} onClick={() => setOpen(false)}>Retrouver ma conversation en cours →</Link>}
              <label>Votre nom<input required minLength={2} maxLength={120} autoComplete="name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
              <label>Votre e-mail <small>pour être prévenu de notre réponse</small><input required type="email" maxLength={200} autoComplete="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
              <label>Votre question<textarea required minLength={5} maxLength={4000} rows={4} value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} placeholder="Quantité, épaisseur, livraison, conseil de pose…" /></label>
              <input className="q-hp" tabIndex={-1} autoComplete="off" aria-hidden="true" value={f.website} onChange={(e) => setF({ ...f, website: e.target.value })} />
              {err && <p className="form-err" role="alert">{err}</p>}
              <button className="btn btn-primary" disabled={busy}>{busy ? "Envoi…" : "Envoyer ma question"}</button>
              <p className="q-legal">Votre nom et votre e-mail servent uniquement à vous répondre. <Link href="/confidentialite">Données personnelles</Link></p>
            </form>
          )}
        </div>
      )}
    </>
  );
}
