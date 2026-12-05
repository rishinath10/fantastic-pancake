import { db, getOrCreateConversation, type Channel, type Conversation, type Guest } from "./db.ts";
import { runAgent } from "./agent.ts";
import { sendWhatsApp, type Outbound } from "./whatsapp.ts";

export interface StoredOutbound {
  type: "text" | "image";
  text?: string;
  url?: string;
  caption?: string;
}

/** Stores outbound messages and, on WhatsApp, sends them. */
export async function deliver(conversation: Conversation, guest: Guest, items: Outbound[], role: "assistant" | "staff" | "system" = "assistant") {
  for (const item of items) {
    let waId: string | null = null;
    let failed: string | null = null;
    if (conversation.channel === "whatsapp") {
      try {
        waId = await sendWhatsApp(guest.wa_phone, item);
      } catch (e) {
        failed = String(e);
        console.error(failed);
      }
    }
    await db.from("messages").insert({
      conversation_id: conversation.id,
      role,
      kind: item.type,
      content: item.type === "text" ? item.text : (item.caption ?? null),
      media_url: item.type === "image" ? item.url : null,
      wa_message_id: waId,
    });
    if (failed) {
      await db.from("messages").insert({ conversation_id: conversation.id, role: "system", content: `Delivery failed: ${failed.slice(0, 500)}` });
    }
  }
  await db.from("conversations").update({ last_message_at: new Date().toISOString() }).eq("id", conversation.id);
}

/**
 * Handles one incoming guest message end to end.
 * Returns the outbound messages (also stored, and sent when the channel is WhatsApp).
 * Returns null when the message was a duplicate.
 */
export async function handleIncoming(opts: {
  phone: string; name: string | null; text: string; channel: Channel; waMessageId?: string;
}): Promise<{ conversationId: string; outbound: Outbound[] } | null> {
  const { guest, conversation } = await getOrCreateConversation(opts.phone, opts.name, opts.channel);

  const { error } = await db.from("messages").insert({
    conversation_id: conversation.id, role: "guest", content: opts.text, wa_message_id: opts.waMessageId ?? null,
  });
  if (error) {
    if (error.code === "23505") return null; // WhatsApp retried a message we already handled
    throw error;
  }
  await db.from("conversations").update({ last_message_at: new Date().toISOString() }).eq("id", conversation.id);

  if (conversation.mode === "human") return { conversationId: conversation.id, outbound: [] };

  let outbound: Outbound[];
  try {
    outbound = await runAgent(guest, conversation);
  } catch (e) {
    console.error("agent failed", e);
    await db.from("messages").insert({ conversation_id: conversation.id, role: "system", content: `Agent error: ${String(e).slice(0, 500)}` });
    outbound = [{ type: "text", text: "Sorry, something went wrong on our side. Please try again in a moment." }];
  }
  await deliver(conversation, guest, outbound);
  return { conversationId: conversation.id, outbound };
}
