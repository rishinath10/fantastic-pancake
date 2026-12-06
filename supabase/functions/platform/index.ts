// Single Edge Function with path routing:
//   /platform/whatsapp-webhook   Meta webhook (signature-checked)
//   /platform/payment-webhook    live gateway webhook (adapter-checked)
//   /platform/mock-pay           test-mode checkout
//   /platform/simulator-chat     admin chat simulator (admin JWT required)
//   /platform/staff-reply        admin replies / AI-human switch (admin JWT required)
//   /platform/web-book           booking from the public website (no sign-in)
// Deployed with verify_jwt = false because webhooks can't send a Supabase JWT;
// admin routes check the caller's JWT themselves.
import { corsHeaders, json } from "./lib/env.ts";
import whatsappWebhook from "./routes/whatsapp-webhook.ts";
import paymentWebhook from "./routes/payment-webhook.ts";
import mockPay from "./routes/mock-pay.ts";
import simulatorChat from "./routes/simulator-chat.ts";
import staffReply from "./routes/staff-reply.ts";
import webBook from "./routes/web-book.ts";

const routes: Record<string, (req: Request) => Promise<Response>> = {
  "whatsapp-webhook": whatsappWebhook,
  "payment-webhook": paymentWebhook,
  "mock-pay": mockPay,
  "simulator-chat": simulatorChat,
  "staff-reply": staffReply,
  "web-book": webBook,
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const parts = new URL(req.url).pathname.split("/").filter(Boolean);
  const route = parts[parts.length - 1];
  const handler = routes[route];
  if (!handler) return json({ error: "Not found" }, 404);
  try {
    return await handler(req);
  } catch (e) {
    console.error(route, e);
    return json({ error: "Internal error" }, 500);
  }
});
