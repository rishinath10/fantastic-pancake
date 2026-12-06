import { Link, NavLink, Outlet } from "react-router-dom";
import { Home } from "lucide-react";
import { BRAND } from "../lib/brand";
import { useAuth } from "../lib/auth";

export default function PublicLayout() {
  const { session } = useAuth();
  const nav = ({ isActive }: { isActive: boolean }) =>
    `rounded-full px-3 py-2 text-sm font-semibold ${isActive ? "bg-stone-100 text-ink" : "text-stone-600 hover:bg-stone-100"}`;
  return (
    <div className="flex min-h-screen flex-col bg-white">
      <header className="sticky top-0 z-[1000] border-b border-stone-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 md:px-8">
          <Link to="/" className="flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-600 text-white"><Home size={18} /></span>
            <span className="text-lg font-bold tracking-tight text-ink">{BRAND.name}</span>
          </Link>
          <nav className="flex items-center gap-1">
            <NavLink to="/host" className={nav}><span className="hidden sm:inline">Become a host</span><span className="sm:hidden">Host</span></NavLink>
            <NavLink to="/my-bookings" className={nav}><span className="hidden sm:inline">My bookings</span><span className="sm:hidden">Bookings</span></NavLink>
            <Link to={session ? "/dashboard" : "/login"} className="rounded-full border border-stone-300 px-3 py-2 text-sm font-semibold text-ink hover:shadow-sm">
              {session ? "Dashboard" : "Host login"}
            </Link>
          </nav>
        </div>
      </header>
      <main className="flex-1"><Outlet /></main>
      <footer className="border-t border-stone-200 bg-stone-50">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-8 text-sm text-stone-500 md:flex-row md:justify-between md:px-8">
          <p>© {new Date().getFullYear()} {BRAND.name} · operated by {BRAND.company}</p>
          <div className="flex gap-4">
            <Link to="/host" className="hover:text-ink">List your homestay</Link>
            <Link to="/my-bookings" className="hover:text-ink">Find my booking</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
