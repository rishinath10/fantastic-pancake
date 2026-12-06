// Central place for configuration read from Edge Function secrets.
export const env = {
  supabaseUrl: Deno.env.get("SUPABASE_URL")!,
  serviceRoleKey: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  anonKey: Deno.env.get("SUPABASE_ANON_KEY")!,

  // AI provider: "gemini" (default) or "anthropic"
  aiProvider: (Deno.env.get("AI_PROVIDER") ?? "gemini").toLowerCase(),
  geminiKey: Deno.env.get("GEMINI_API_KEY") ?? "",
  anthropicKey: Deno.env.get("ANTHROPIC_API_KEY") ?? "",
  aiModel: Deno.env.get("AI_MODEL") ?? "",

  waToken: Deno.env.get("WHATSAPP_ACCESS_TOKEN") ?? "",
  waPhoneNumberId: Deno.env.get("WHATSAPP_PHONE_NUMBER_ID") ?? "",
  waVerifyToken: Deno.env.get("WHATSAPP_VERIFY_TOKEN") ?? "",
  waAppSecret: Deno.env.get("WHATSAPP_APP_SECRET") ?? "",
  waGraphVersion: Deno.env.get("WHATSAPP_GRAPH_VERSION") ?? "v23.0",

  // Public URL of the web app (used for payment links), e.g. https://stays.example.com
  appUrl: (Deno.env.get("APP_URL") ?? "http://localhost:5173").replace(/\/$/, ""),
  paymentsMode: Deno.env.get("PAYMENTS_MODE") ?? "mock",
  holdMinutes: Number(Deno.env.get("HOLD_MINUTES") ?? "15"),
  supportPhone: Deno.env.get("SUPPORT_PHONE") ?? "",
};

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
