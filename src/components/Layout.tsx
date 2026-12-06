import { NavLink, Outlet } from "react-router-dom";
import { BedDouble, CalendarCheck, Home, LogOut, MessageCircle, Bot, Users } from "lucide-react";
import { useAuth } from "../lib/auth";
import { supabase } from "../lib/supabase";

const link = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium ${isActive ? "bg-brand-600 text-white" : "text-stone-700 hover:bg-stone-100"}`;

export default function Layout() {
  const { role, host, session } = useAuth();
  const isAdmin = role === "admin";
  return (
    <div className="min-h-screen md:flex">
      <aside className="border-b border-stone-200 bg-white p-4 md:min-h-screen md:w-60 md:border-b-0 md:border-r">
        <div className="mb-6 flex items-center gap-2">
          <div className="grid h-9 w-9 place-items-center rounded-xl bg-brand-600 text-white"><Home size={18} /></div>
          <div>
            <p className="text-sm font-bold text-ink">Homestay Platform</p>
            <p className="text-xs text-stone-500">{isAdmin ? "Admin" : host?.business_name ?? "Host"}</p>
          </div>
        </div>
        <nav className="flex flex-wrap gap-1 md:flex-col">
          <NavLink to="/dashboard/bookings" className={link}><CalendarCheck size={16} />Bookings</NavLink>
          <NavLink to="/dashboard/listings" className={link}><BedDouble size={16} />Listings</NavLink>
          {isAdmin && <>
            <p className="mt-4 hidden px-3 text-xs font-semibold uppercase text-stone-400 md:block">Admin</p>
            <NavLink to="/dashboard/admin/chats" className={link}><MessageCircle size={16} />Chats</NavLink>
            <NavLink to="/dashboard/admin/simulator" className={link}><Bot size={16} />Chat simulator</NavLink>
            <NavLink to="/dashboard/admin/hosts" className={link}><Users size={16} />Hosts</NavLink>
          </>}
        </nav>
        <div className="mt-6 border-t border-stone-200 pt-4 text-xs text-stone-500">
          <NavLink to="/" className="mb-3 block font-semibold text-stone-700 hover:text-ink">View public website →</NavLink>
          <p className="truncate">{session?.user.email}</p>
          <button className="mt-2 flex items-center gap-2 font-semibold text-stone-700" onClick={() => supabase.auth.signOut()}>
            <LogOut size={14} />Sign out
          </button>
        </div>
      </aside>
      <main className="flex-1 p-4 md:p-8"><Outlet /></main>
    </div>
  );
}
