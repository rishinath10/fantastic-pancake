import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { useAuth } from "../lib/auth";

export default function Onboarding() {
  const { session, host, refresh } = useAuth();
  const nav = useNavigate();
  const [form, setForm] = useState({ business_name: "", contact_name: "", phone: "", ssm_no: "" });
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (host) return <Navigate to="/dashboard/listings" replace />;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr(null);
    const phone = form.phone.replace(/\D/g, "").replace(/^0/, "60");
    const { error } = await supabase.from("hosts").insert({ ...form, phone, owner_id: session!.user.id });
    setBusy(false);
    if (error) return setErr(error.message);
    await refresh();
    nav("/dashboard/listings");
  }

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });
  return (
    <form onSubmit={save} className="card mx-auto max-w-lg space-y-4">
      <h1 className="text-xl font-bold text-ink">Set up your host profile</h1>
      <p className="text-sm text-stone-500">We review every host before their listings go live.</p>
      <div><label className="label">Business or host name</label><input className="input" value={form.business_name} onChange={set("business_name")} required /></div>
      <div><label className="label">Contact person</label><input className="input" value={form.contact_name} onChange={set("contact_name")} /></div>
      <div><label className="label">WhatsApp number (for booking alerts)</label><input className="input" placeholder="012-345 6789" value={form.phone} onChange={set("phone")} required /></div>
      <div><label className="label">SSM registration no. (optional)</label><input className="input" value={form.ssm_no} onChange={set("ssm_no")} /></div>
      {err && <p className="text-sm text-red-600">{err}</p>}
      <button className="btn-primary" disabled={busy}>Save and continue</button>
    </form>
  );
}
