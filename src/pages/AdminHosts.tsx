import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import type { Host, HostStatus } from "../lib/types";

export default function AdminHosts() {
  const [hosts, setHosts] = useState<Host[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [form, setForm] = useState({ business_name: "", contact_name: "", phone: "" });

  const load = () => supabase.from("hosts").select("*").order("created_at", { ascending: false })
    .then(({ data }) => setHosts((data as Host[]) ?? []));
  useEffect(() => { load(); }, []);

  async function update(h: Host, patch: { status?: HostStatus; commission?: number; gateway?: string }) {
    const { error } = await supabase.rpc("admin_update_host", {
      p_host: h.id, p_status: patch.status ?? null, p_commission: patch.commission ?? null, p_gateway_account: patch.gateway ?? null,
    });
    setMsg(error ? error.message : `Updated ${h.business_name}`);
    load();
  }

  async function addManaged(e: React.FormEvent) {
    e.preventDefault();
    const phone = form.phone.replace(/\D/g, "").replace(/^0/, "60");
    const { error } = await supabase.from("hosts").insert({ ...form, phone, owner_id: null });
    setMsg(error ? error.message : "Host added (pending). Approve it below.");
    setForm({ business_name: "", contact_name: "", phone: "" });
    load();
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-ink">Hosts</h1>
      <form onSubmit={addManaged} className="card flex flex-wrap items-end gap-3">
        <div className="flex-1"><label className="label">Add a host you manage (no login)</label><input className="input" placeholder="Business name" value={form.business_name} onChange={(e) => setForm({ ...form, business_name: e.target.value })} required /></div>
        <div><label className="label">Contact</label><input className="input" value={form.contact_name} onChange={(e) => setForm({ ...form, contact_name: e.target.value })} /></div>
        <div><label className="label">WhatsApp</label><input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required /></div>
        <button className="btn-ghost">Add host</button>
      </form>
      {msg && <p className="text-sm text-stone-600">{msg}</p>}
      <div className="card overflow-x-auto p-0">
        <table className="w-full text-sm">
          <thead className="bg-stone-50 text-left text-xs uppercase text-stone-500">
            <tr><th className="p-3">Host</th><th className="p-3">WhatsApp</th><th className="p-3">Commission</th><th className="p-3">Gateway account</th><th className="p-3">Status</th></tr>
          </thead>
          <tbody>
            {hosts.map((h) => (
              <tr key={h.id} className="border-t border-stone-100">
                <td className="p-3 font-medium">{h.business_name}<span className="block text-xs text-stone-500">{h.contact_name}{h.owner_id ? "" : " · managed"}</span></td>
                <td className="p-3">+{h.phone}</td>
                <td className="p-3">
                  <input className="input w-20" type="number" step="0.5" min={0} max={50} defaultValue={Number(h.commission_rate) * 100}
                    onBlur={(e) => Number(e.target.value) / 100 !== Number(h.commission_rate) && update(h, { commission: Number(e.target.value) / 100 })} /> %
                </td>
                <td className="p-3">
                  <input className="input w-40" placeholder="linked account id" defaultValue={h.gateway_account_id ?? ""}
                    onBlur={(e) => e.target.value !== (h.gateway_account_id ?? "") && update(h, { gateway: e.target.value })} />
                </td>
                <td className="p-3">
                  <select className="input w-32" value={h.status} onChange={(e) => update(h, { status: e.target.value as HostStatus })}>
                    <option value="pending">pending</option><option value="active">active</option><option value="suspended">suspended</option>
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
