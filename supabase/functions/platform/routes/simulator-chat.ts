// Chat simulator for admins: talk to the booking agent without WhatsApp.
import { corsHeaders, json } from "../lib/env.ts";
import { db, requireAdmin } from "../lib/db.ts";
import { handleIncoming } from "../lib/chat.ts";

export default async function handler(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  if (!(await requireAdmin(req))) return json({ error: "Admins only" }, 403);

  const body = await req.json().catch(() => ({}));
  const phone = String(body.phone ?? "").replace(/\D/g, "");
  if (phone.length < 8) return json({ error: "Enter a test phone number" }, 400);

  if (body.reset) {
    const { data: guest } = await db.from("guests").select("id").eq("wa_phone", phone).maybeSingle();
    if (guest) {
      await db.from("conversations").delete().eq("guest_id", guest.id).eq("channel", "simulator");
    }
    return json({ ok: true });
  }

  const text = String(body.text ?? "").trim().slice(0, 2000);
  if (!text) return json({ error: "Empty message" }, 400);

  const result = await handleIncoming({ phone, name: body.name ?? null, text, channel: "simulator" });
  return json(result ?? { outbound: [] });
}
