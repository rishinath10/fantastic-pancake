import { useEffect, useRef, useState } from "react";
import { formatDistanceToNow } from "date-fns";
import { Bot, Send, UserRound } from "lucide-react";
import { callPlatform, supabase } from "../lib/supabase";
import ChatBubble, { type ChatMessage } from "../components/ChatBubble";

interface Conv {
  id: string;
  channel: "whatsapp" | "simulator";
  mode: "ai" | "human";
  handover_reason: string | null;
  last_message_at: string;
  guests: { wa_phone: string; name: string | null } | null;
}

export default function Conversations() {
  const [convs, setConvs] = useState<Conv[]>([]);
  const [active, setActive] = useState<string | null>(null);
  const [msgs, setMsgs] = useState<ChatMessage[]>([]);
  const [text, setText] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const end = useRef<HTMLDivElement>(null);

  const loadConvs = () => supabase.from("conversations").select("*, guests(wa_phone,name)")
    .order("last_message_at", { ascending: false }).limit(100).then(({ data }) => setConvs((data as Conv[]) ?? []));
  const loadMsgs = (id: string) => supabase.from("messages").select("*").eq("conversation_id", id)
    .order("created_at").limit(500).then(({ data }) => setMsgs((data as ChatMessage[]) ?? []));

  useEffect(() => {
    loadConvs();
    const ch = supabase.channel("chats")
      .on("postgres_changes", { event: "*", schema: "public", table: "conversations" }, loadConvs)
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, []);

  useEffect(() => {
    if (!active) return;
    loadMsgs(active);
    const ch = supabase.channel(`msgs-${active}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `conversation_id=eq.${active}` },
        (p) => setMsgs((m) => [...m, p.new as ChatMessage]))
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [active]);

  useEffect(() => { end.current?.scrollIntoView(); }, [msgs]);

  const conv = convs.find((c) => c.id === active);

  async function act(body: { text?: string; mode?: "ai" | "human" }) {
    if (!active) return;
    setErr(null);
    try { await callPlatform("staff-reply", { conversation_id: active, ...body }); loadConvs(); }
    catch (e) { setErr((e as Error).message); }
  }

  return (
    <div className="grid h-[calc(100vh-4rem)] gap-4 md:grid-cols-[320px_1fr]">
      <div className="card overflow-y-auto p-0">
        <h1 className="border-b border-stone-100 p-4 text-lg font-bold text-ink">Chats</h1>
        {convs.map((c) => (
          <button key={c.id} onClick={() => setActive(c.id)}
            className={`flex w-full items-start justify-between gap-2 border-b border-stone-100 p-4 text-left ${active === c.id ? "bg-brand-50" : "hover:bg-stone-50"}`}>
            <div>
              <p className="font-semibold text-ink">{c.guests?.name ?? `+${c.guests?.wa_phone}`}</p>
              <p className="text-xs text-stone-500">+{c.guests?.wa_phone} · {c.channel}</p>
              {c.mode === "human" && <p className="mt-1 text-xs font-semibold text-amber-700">Needs a human{c.handover_reason ? `: ${c.handover_reason}` : ""}</p>}
            </div>
            <span className="whitespace-nowrap text-[10px] text-stone-400">{formatDistanceToNow(new Date(c.last_message_at), { addSuffix: true })}</span>
          </button>
        ))}
        {!convs.length && <p className="p-4 text-sm text-stone-500">No chats yet.</p>}
      </div>

      <div className="flex min-h-0 flex-col rounded-2xl border border-stone-200 bg-[#efeae2]">
        {conv ? <>
          <div className="flex items-center justify-between gap-2 border-b border-stone-200 bg-white p-3">
            <p className="font-semibold text-ink">{conv.guests?.name ?? `+${conv.guests?.wa_phone}`}</p>
            {conv.mode === "ai"
              ? <button className="btn-ghost" onClick={() => act({ mode: "human" })}><UserRound size={16} />Take over</button>
              : <button className="btn-ghost" onClick={() => act({ mode: "ai" })}><Bot size={16} />Hand back to AI</button>}
          </div>
          <div className="flex-1 space-y-2 overflow-y-auto p-4">
            {msgs.map((m, i) => <ChatBubble key={m.id ?? i} m={m} />)}
            <div ref={end} />
          </div>
          {err && <p className="bg-red-50 p-2 text-xs text-red-700">{err}</p>}
          <form className="flex gap-2 border-t border-stone-200 bg-white p-3"
            onSubmit={(e) => { e.preventDefault(); if (text.trim()) { act({ text }); setText(""); } }}>
            <input className="input" placeholder="Reply as the team (pauses the AI)" value={text} onChange={(e) => setText(e.target.value)} />
            <button className="btn-primary" aria-label="Send"><Send size={16} /></button>
          </form>
        </> : <p className="m-auto text-sm text-stone-500">Choose a chat</p>}
      </div>
    </div>
  );
}
