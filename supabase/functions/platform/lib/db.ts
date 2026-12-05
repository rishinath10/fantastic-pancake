import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";
import { env } from "./env.ts";

// Service-role client: bypasses RLS. Only used inside Edge Functions.
export const db: SupabaseClient = createClient(env.supabaseUrl, env.serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

/** Returns the signed-in user's id if the request carries an admin's JWT, else null. */
export async function requireAdmin(req: Request): Promise<string | null> {
  const auth = req.headers.get("Authorization") ?? "";
  const token = auth.replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) return null;
  const { data: profile } = await db.from("profiles").select("role").eq("id", data.user.id).single();
  return profile?.role === "admin" ? data.user.id : null;
}

export type Channel = "whatsapp" | "simulator";

export interface Conversation {
  id: string;
  guest_id: string;
  channel: Channel;
  mode: "ai" | "human";
}

export interface Guest {
  id: string;
  wa_phone: string;
  name: string | null;
}

export async function getOrCreateConversation(phone: string, name: string | null, channel: Channel) {
  const cleanPhone = phone.replace(/\D/g, "");
  const { data: existing } = await db.from("guests").select("*").eq("wa_phone", cleanPhone).maybeSingle();
  let guest = existing as Guest | null;
  if (!guest) {
    const { data, error } = await db.from("guests").insert({ wa_phone: cleanPhone, name }).select().single();
    if (error) throw error;
    guest = data as Guest;
  } else if (name && !guest.name) {
    await db.from("guests").update({ name }).eq("id", guest.id);
    guest.name = name;
  }

  const { data: conv } = await db.from("conversations").select("*")
    .eq("guest_id", guest.id).eq("channel", channel).maybeSingle();
  if (conv) return { guest, conversation: conv as Conversation };

  const { data: created, error } = await db.from("conversations")
    .insert({ guest_id: guest.id, channel }).select().single();
  if (error) throw error;
  return { guest, conversation: created as Conversation };
}
