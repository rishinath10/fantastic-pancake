// Meta WhatsApp Cloud API webhook. Deploy with verify_jwt = false (Meta signs requests instead).
import { env } from "../lib/env.ts";
import { handleIncoming } from "../lib/chat.ts";
import { markRead, verifySignature } from "../lib/whatsapp.ts";

declare const EdgeRuntime: { waitUntil(p: Promise<unknown>): void };

export default async function handler(req: Request): Promise<Response> {
  const url = new URL(req.url);

  // Webhook verification handshake
  if (req.method === "GET") {
    if (url.searchParams.get("hub.mode") === "subscribe" &&
        env.waVerifyToken && url.searchParams.get("hub.verify_token") === env.waVerifyToken) {
      return new Response(url.searchParams.get("hub.challenge") ?? "", { status: 200 });
    }
    return new Response("Forbidden", { status: 403 });
  }
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });

  const raw = await req.text();
  if (!(await verifySignature(raw, req.headers.get("x-hub-signature-256")))) {
    return new Response("Invalid signature", { status: 401 });
  }

  let payload: any;
  try { payload = JSON.parse(raw); } catch { return new Response("Bad JSON", { status: 400 }); }

  const jobs: Promise<unknown>[] = [];
  for (const entry of payload.entry ?? []) {
    for (const change of entry.changes ?? []) {
      const value = change.value ?? {};
      const names = new Map<string, string>(
        (value.contacts ?? []).map((c: any) => [c.wa_id, c.profile?.name ?? null]),
      );
      for (const m of value.messages ?? []) {
        let text: string;
        if (m.type === "text") text = m.text?.body ?? "";
        else if (m.type === "interactive") text = m.interactive?.button_reply?.title ?? m.interactive?.list_reply?.title ?? "";
        else if (m.type === "button") text = m.button?.text ?? "";
        else text = `[Guest sent a ${m.type} message. Ask them to type their request as text.]`;
        if (!text) continue;
        jobs.push((async () => {
          await markRead(m.id);
          await handleIncoming({ phone: m.from, name: names.get(m.from) ?? null, text, channel: "whatsapp", waMessageId: m.id });
        })().catch((e) => console.error("handle failed", e)));
      }
    }
  }

  // Reply to Meta immediately; finish the work in the background.
  EdgeRuntime.waitUntil(Promise.all(jobs));
  return new Response("OK", { status: 200 });
}
