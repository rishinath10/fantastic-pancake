import { format } from "date-fns";

export interface ChatMessage {
  id?: string;
  role: "guest" | "assistant" | "staff" | "system";
  kind: "text" | "image";
  content: string | null;
  media_url?: string | null;
  created_at?: string;
}

function linkify(text: string) {
  return text.split(/(https?:\/\/\S+)/g).map((part, i) =>
    /^https?:\/\//.test(part)
      ? <a key={i} href={part} target="_blank" rel="noreferrer" className="break-all font-semibold text-brand-700 underline">{part}</a>
      : <span key={i}>{part}</span>,
  );
}

export default function ChatBubble({ m }: { m: ChatMessage }) {
  if (m.role === "system" && m.content?.startsWith("Delivery failed") || m.role === "system" && m.content?.startsWith("Agent error")) {
    return <p className="mx-auto max-w-md rounded-lg bg-red-50 px-3 py-1 text-center text-xs text-red-700">{m.content}</p>;
  }
  const mine = m.role === "guest";
  const color = mine ? "bg-[#d9fdd3]" : m.role === "staff" ? "bg-sky-50 border border-sky-200" : "bg-white";
  return (
    <div className={`flex ${mine ? "justify-end" : "justify-start"}`}>
      <div className={`max-w-[80%] rounded-2xl px-3 py-2 text-sm text-ink shadow-sm ${color}`}>
        {m.role === "staff" && <p className="mb-1 text-xs font-semibold text-sky-700">Team</p>}
        {m.kind === "image" && m.media_url && <img src={m.media_url} alt={m.content ?? "Photo"} className="mb-1 max-h-60 rounded-xl object-cover" />}
        {m.content && <p className="whitespace-pre-wrap">{linkify(m.content)}</p>}
        {m.created_at && <p className="mt-1 text-right text-[10px] text-stone-400">{format(new Date(m.created_at), "HH:mm")}</p>}
      </div>
    </div>
  );
}
