import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { clean, isEmail } from "@/lib/supabase-rest";
import { adminConfigured } from "@/lib/supabase-admin";
import { createConversation, getByToken, messagesOf, recentConversations } from "@/lib/conversations";
import { mailConversation, notifyTeam } from "@/lib/mail";
import { SITE } from "@/lib/site";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });
const noStore = { "Cache-Control": "no-store" };

/** Une question posée sur le site : ouvre une conversation, prévient l'équipe et envoie au client le lien de sa conversation. */
export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return bad("Requête invalide."); }
  if (clean(body.website, 200)) return NextResponse.json({ ok: true }); // champ piège pour les robots
  if (!adminConfigured()) return bad("La messagerie n'est pas disponible pour le moment.", 503);
  const name = clean(body.name, 120), email = clean(body.email, 200).toLowerCase(), message = clean(body.message, 4000), page = clean(body.page, 300) || null;
  if (name.length < 2) return bad("Indiquez votre nom.");
  if (!isEmail(email)) return bad("Indiquez une adresse e-mail valide, pour être prévenu de notre réponse.");
  if (message.length < 5) return bad("Écrivez votre question en quelques mots.");
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim();
  const ipHash = ip ? createHash("sha256").update(`isolaine-question|${ip}`).digest("hex").slice(0, 32) : null;
  try {
    if (ipHash && (await recentConversations(ipHash, new Date(Date.now() - 3600000).toISOString())) >= 5) return bad("Trop de questions envoyées. Réessayez plus tard.", 429);
    const conv = await createConversation({ name, email, page, ipHash, body: message });
    const link = `${SITE.url}/question/${conv.token}`;
    await Promise.all([
      notifyTeam(`Nouvelle question de ${name}`, [["Nom", name], ["E-mail", email], ["Page", page || "non précisée"], ["Question", message], ["Répondre", `${SITE.url}/admin (onglet Messages)`]], email),
      mailConversation({ to: email, subject: "Votre question à Isolaine", intro: `Bonjour ${name.split(/\s+/)[0]},\n\nNous avons bien reçu votre question et nous vous répondons au plus vite. Vous serez prévenu par e-mail dès que la réponse sera en ligne.`, quote: message, link, why: `Vous recevez cet e-mail car vous avez posé une question sur ${SITE.domain}.` }),
    ]);
    return NextResponse.json({ ok: true, token: conv.token }, { headers: noStore });
  } catch (e) {
    console.error("question", (e as Error).message);
    return bad("Votre question n'a pas pu être envoyée. Réessayez dans un instant.", 502);
  }
}

/** Lecture d'une conversation par son lien privé. */
export async function GET(req: Request) {
  const t = new URL(req.url).searchParams.get("t") || "";
  try {
    const conv = await getByToken(t);
    if (!conv) return bad("Conversation introuvable.", 404);
    const messages = await messagesOf(conv.id);
    return NextResponse.json({ name: conv.name, status: conv.status, messages }, { headers: noStore });
  } catch (e) {
    console.error("question lecture", (e as Error).message);
    return bad("Lecture impossible. Réessayez dans un instant.", 502);
  }
}
