// Messagerie clients : questions posées sur le site et réponses de l'équipe (tables conversations et conversation_messages, clé de service uniquement).
import { randomBytes } from "node:crypto";
import { sb, sbRows } from "@/lib/supabase-admin";

export type Conversation = { id: string; token: string; name: string; email: string; page: string | null; status: string; created_at: string; updated_at: string };
export type Msg = { id: number; author: "client" | "equipe"; body: string; created_at: string };

const q = encodeURIComponent;
const COLS = "id,token,name,email,page,status,created_at,updated_at";
export const validToken = (t: string) => /^[a-f0-9]{40}$/.test(t);
export const newToken = () => randomBytes(20).toString("hex");

export async function createConversation(c: { name: string; email: string; page: string | null; ipHash: string | null; body: string }) {
  const token = newToken();
  const conv = ((await (await sb(`conversations?select=${COLS}`, { method: "POST", headers: { Prefer: "return=representation" }, body: JSON.stringify({ token, name: c.name, email: c.email, page: c.page, ip_hash: c.ipHash }) })).json()) as Conversation[])[0];
  await addMessage(conv.id, "client", c.body);
  return conv;
}

export async function addMessage(conversationId: string, author: "client" | "equipe", body: string) {
  await sb("conversation_messages", { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ conversation_id: conversationId, author, body }) });
  await sb(`conversations?id=eq.${conversationId}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ status: author === "client" ? "à répondre" : "répondue", updated_at: new Date().toISOString() }) });
}

export const getByToken = async (token: string) => (validToken(token) ? (await sbRows<Conversation>(`conversations?token=eq.${token}&select=${COLS}&limit=1`))[0] ?? null : null);
export const getById = async (id: string) => (/^[0-9a-f-]{36}$/.test(id) ? (await sbRows<Conversation>(`conversations?id=eq.${id}&select=${COLS}&limit=1`))[0] ?? null : null);
export const messagesOf = (id: string) => sbRows<Msg>(`conversation_messages?conversation_id=eq.${id}&select=id,author,body,created_at&order=created_at.asc&limit=500`);
export const listConversations = () => sbRows<Conversation>(`conversations?select=${COLS}&order=updated_at.desc&limit=100`);
export const setStatus = (id: string, status: string) => sb(`conversations?id=eq.${id}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ status }) });

/** Nombre de conversations ouvertes récemment depuis une même origine (limite anti-abus). */
export async function recentConversations(ipHash: string, sinceIso: string) {
  return (await sbRows<{ id: string }>(`conversations?ip_hash=eq.${q(ipHash)}&created_at=gte.${q(sinceIso)}&select=id&limit=20`)).length;
}
/** Nombre de messages récents du client dans une conversation (limite anti-abus). */
export async function recentClientMessages(id: string, sinceIso: string) {
  return (await sbRows<{ id: number }>(`conversation_messages?conversation_id=eq.${id}&author=eq.client&created_at=gte.${q(sinceIso)}&select=id&limit=30`)).length;
}
