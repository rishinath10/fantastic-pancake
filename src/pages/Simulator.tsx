import { useEffect, useRef, useState } from "react";
import { RotateCcw, Send } from "lucide-react";
import { callPlatform } from "../lib/supabase";
import ChatBubble, { type ChatMessage } from "../components/ChatBubble";

interface Outbound { type: "text" | "image"; text?: string; url?: string; caption?: string }

export default function Simulator() {
  const [phone, setPhone] = useState("60111234567");
  const [name, setName] = useState("Test Guest");
  const [text, setText] = useState("");
  const [msgs, setMsgs] = useState<ChatMessage[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs, busy]);

  async function send(e?: React.FormEvent) {
    e?.preventDefault();
    const body = text.trim();
    if (!body || busy) return;
    setText(""); setErr(null); setBusy(true);
    setMsgs((m) => [...m, { role: "guest", kind: "text", content: body, created_at: new Date().toISOString() }]);
    try {
      const res = await callPlatform<{ outbound: Outbound[] }>("simulator-chat", { phone, name, text: body });
      const now = new Date().toISOString();
      setMsgs((m) => [...m, ...res.outbound.map((o): ChatMessage => o.type === "image"
        ? { role: "assistant", kind: "image", content: o.caption ?? null, media_url: o.url, created_at: now }
        : { role: "assistant", kind: "text", content: o.text ?? "", created_at: now })]);
    } catch (e) {
      setErr(String((e as Error).message));
    } finally {
      setBusy(false);
    }
  }

  async function reset() {
    await callPlatform("simulator-chat", { phone, reset: true }).catch(() => {});
    setMsgs([]);
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-ink">Chat simulator</h1>
        <p className="text-sm text-stone-500">Talk to the booking assistant exactly as a guest would on WhatsApp. Uses real listings, holds and test payments.</p>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <div><label className="label">Guest phone</label><input className="input w-40" value={phone} onChange={(e) => setPhone(e.target.value)} /></div>
        <div><label className="label">Guest name</label><input className="input w-40" value={name} onChange={(e) => setName(e.target.value)} /></div>
        <button className="btn-ghost" onClick={reset}><RotateCcw size={16} />New chat</button>
      </div>
      <div className="flex h-[60vh] flex-col rounded-2xl border border-stone-200 bg-[#efeae2]">
        <div className="flex-1 space-y-2 overflow-y-auto p-4">
          {!msgs.length && <p className="mt-10 text-center text-sm text-stone-500">Try: “Hi, homestay Melaka for 6 pax this Friday to Sunday, ada pool?”</p>}
          {msgs.map((m, i) => <ChatBubble key={i} m={m} />)}
          {busy && <p className="text-xs text-stone-500">Assistant is typing…</p>}
          {err && <p className="rounded-lg bg-red-50 p-2 text-xs text-red-700">{err}</p>}
          <div ref={end} />
        </div>
        <form onSubmit={send} className="flex gap-2 border-t border-stone-200 bg-white p-3">
          <input className="input" placeholder="Type a message" value={text} onChange={(e) => setText(e.target.value)} />
          <button className="btn-primary" disabled={busy || !text.trim()} aria-label="Send"><Send size={16} /></button>
        </form>
      </div>
    </div>
  );
}
