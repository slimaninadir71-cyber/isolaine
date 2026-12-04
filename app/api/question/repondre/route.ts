import { NextResponse } from "next/server";
import { clean } from "@/lib/supabase-rest";
import { addMessage, getByToken, recentClientMessages } from "@/lib/conversations";
import { notifyTeam } from "@/lib/mail";
import { SITE } from "@/lib/site";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });

/** Le client répond dans sa conversation (lien privé). L'équipe est prévenue par e-mail. */
export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return bad("Requête invalide."); }
  const t = clean(body.t, 60), message = clean(body.message, 4000);
  if (message.length < 2) return bad("Votre message est vide.");
  try {
    const conv = await getByToken(t);
    if (!conv) return bad("Conversation introuvable.", 404);
    if (conv.status === "fermée") return bad("Cette conversation est close. Posez une nouvelle question avec le bouton « Poser une question ».", 409);
    if ((await recentClientMessages(conv.id, new Date(Date.now() - 3600000).toISOString())) >= 15) return bad("Trop de messages envoyés. Réessayez plus tard.", 429);
    await addMessage(conv.id, "client", message);
    await notifyTeam(`Nouveau message de ${conv.name}`, [["Nom", conv.name], ["E-mail", conv.email], ["Message", message], ["Répondre", `${SITE.url}/admin (onglet Messages)`]], conv.email);
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("question réponse", (e as Error).message);
    return bad("Votre message n'a pas pu être envoyé. Réessayez dans un instant.", 502);
  }
}
