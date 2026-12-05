import { env } from "./env.ts";

export type Outbound =
  | { type: "text"; text: string }
  | { type: "image"; url: string; caption?: string };

const graph = () => `https://graph.facebook.com/${env.waGraphVersion}/${env.waPhoneNumberId}/messages`;

export function whatsappConfigured(): boolean {
  return Boolean(env.waToken && env.waPhoneNumberId);
}

/** Sends one message through the WhatsApp Cloud API. Returns the WhatsApp message id. */
export async function sendWhatsApp(to: string, msg: Outbound): Promise<string | null> {
  if (!whatsappConfigured()) throw new Error("WhatsApp is not configured");
  const body = msg.type === "text"
    ? { messaging_product: "whatsapp", to, type: "text", text: { body: msg.text.slice(0, 4096), preview_url: true } }
    : { messaging_product: "whatsapp", to, type: "image", image: { link: msg.url, caption: msg.caption?.slice(0, 1024) } };

  const res = await fetch(graph(), {
    method: "POST",
    headers: { Authorization: `Bearer ${env.waToken}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`WhatsApp send failed (${res.status}): ${JSON.stringify(data?.error ?? data)}`);
  return data?.messages?.[0]?.id ?? null;
}

export async function markRead(waMessageId: string) {
  if (!whatsappConfigured()) return;
  await fetch(graph(), {
    method: "POST",
    headers: { Authorization: `Bearer ${env.waToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", status: "read", message_id: waMessageId }),
  }).catch(() => {});
}

/** Verifies Meta's X-Hub-Signature-256 header against the raw request body. */
export async function verifySignature(rawBody: string, header: string | null): Promise<boolean> {
  if (!env.waAppSecret || !header?.startsWith("sha256=")) return false;
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(env.waAppSecret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(rawBody));
  const expected = Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, "0")).join("");
  const given = header.slice(7);
  if (given.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ given.charCodeAt(i);
  return diff === 0;
}
