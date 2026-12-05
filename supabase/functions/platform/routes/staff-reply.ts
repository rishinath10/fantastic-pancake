// Admins reply to a guest from the dashboard, or switch a chat between AI and human mode.
import { corsHeaders, json } from "../lib/env.ts";
import { db, requireAdmin, type Conversation, type Guest } from "../lib/db.ts";
import { deliver } from "../lib/chat.ts";

export default async function handler(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  if (!(await requireAdmin(req))) return json({ error: "Admins only" }, 403);

  const { conversation_id, text, mode } = await req.json().catch(() => ({}));
  const { data: conv } = await db.from("conversations").select("*, guests(*)").eq("id", conversation_id).maybeSingle();
  if (!conv) return json({ error: "Conversation not found" }, 404);

  if (mode === "ai" || mode === "human") {
    await db.from("conversations").update({ mode, handover_reason: mode === "ai" ? null : conv.handover_reason }).eq("id", conv.id);
  }
  const message = typeof text === "string" ? text.trim().slice(0, 4000) : "";
  if (message) {
    if (conv.mode === "ai" && mode !== "ai") {
      await db.from("conversations").update({ mode: "human" }).eq("id", conv.id); // a human is now talking
    }
    await deliver(conv as Conversation, (conv as any).guests as Guest, [{ type: "text", text: message }], "staff");
  }
  return json({ ok: true });
}
