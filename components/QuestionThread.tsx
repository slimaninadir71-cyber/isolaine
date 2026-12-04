"use client";
import { useCallback, useEffect, useState, type FormEvent } from "react";

type Msg = { id: number; author: "client" | "equipe"; body: string; created_at: string };
const dt = (s: string) => new Date(s).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

/** Fil d'une conversation : messages du client à droite, réponses de l'équipe à gauche. */
export function Bubbles({ messages, clientName, me = "client" }: { messages: Msg[]; clientName: string; me?: "client" | "equipe" }) {
  return (
    <ol className="qt-list">
      {messages.map((m) => (
        <li key={m.id} className={`qt-msg ${m.author === me ? "qt-me" : "qt-them"} ${m.author === "equipe" ? "qt-team" : ""}`}>
          <div className="qt-meta"><b>{m.author === "equipe" ? "L'équipe Isolaine" : clientName}</b> · {dt(m.created_at)}</div>
          <div className="qt-body">{m.body}</div>
        </li>
      ))}
    </ol>
  );
}

export function Thread({ token }: { token: string }) {
  const [d, setD] = useState<{ name: string; status: string; messages: Msg[] } | null>(null);
  const [err, setErr] = useState("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const load = useCallback(async () => {
    try {
      const r = await fetch(`/api/question?t=${token}`, { cache: "no-store" });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Conversation introuvable.");
      setD(j); setErr("");
    } catch (e) { setErr((e as Error).message); }
  }, [token]);
  useEffect(() => {
    load();
    try { localStorage.setItem("isolaine-question", token); } catch { /* stockage indisponible */ }
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, [load, token]);
  const send = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr(""); setSent(false);
    try {
      const r = await fetch("/api/question/repondre", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ t: token, message: text }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || "Votre message n'a pas pu être envoyé.");
      setText(""); setSent(true); await load();
    } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  };
  if (!d) return err ? <p className="form-err" role="alert">{err}</p> : <p className="muted" role="status">Chargement de la conversation…</p>;
  const waiting = d.messages.length > 0 && d.messages[d.messages.length - 1].author === "client";
  return (
    <section className="qt" aria-label="Conversation">
      <Bubbles messages={d.messages} clientName={d.name} />
      {waiting && <p className="qt-wait">Nous avons bien reçu votre message. Vous serez prévenu par e-mail dès que nous aurons répondu (pensez à regarder dans vos spams et dans l'onglet « Promotions »).</p>}
      {d.status === "fermée" ? <p className="muted">Cette conversation est close. Pour une nouvelle question, utilisez le bouton « Poser une question ».</p> : (
        <form className="form" onSubmit={send}>
          <label>Votre message<textarea required rows={4} maxLength={4000} value={text} onChange={(e) => setText(e.target.value)} placeholder="Écrivez votre réponse ou une nouvelle question…" /></label>
          {err && <p className="form-err" role="alert">{err}</p>}
          {sent && <p className="adm-ok" role="status">Message envoyé.</p>}
          <button className="btn btn-primary" disabled={busy}>{busy ? "Envoi…" : "Envoyer"}</button>
        </form>
      )}
    </section>
  );
}
