import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./lib/auth";
import Layout from "./components/Layout";
import PublicLayout from "./components/PublicLayout";
import Home from "./pages/public/Home";
import Search from "./pages/public/Search";
import Stay from "./pages/public/Stay";
import BecomeHost from "./pages/public/BecomeHost";
import MyBookings from "./pages/public/MyBookings";
import Login from "./pages/Login";
import Pay from "./pages/Pay";
import Onboarding from "./pages/Onboarding";
import Bookings from "./pages/Bookings";
import Listings from "./pages/Listings";
import ListingEdit from "./pages/ListingEdit";
import AdminHosts from "./pages/AdminHosts";
import Conversations from "./pages/Conversations";
import Simulator from "./pages/Simulator";

function Protected({ admin = false, children }: { admin?: boolean; children: React.ReactNode }) {
  const { session, role, loading } = useAuth();
  if (loading) return <div className="p-10 text-center text-stone-500">Loading…</div>;
  if (!session) return <Navigate to="/login" replace />;
  if (admin && role !== "admin") return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}

function DashboardHome() {
  const { role, host } = useAuth();
  if (role !== "admin" && !host) return <Navigate to="/dashboard/onboarding" replace />;
  return <Navigate to="/dashboard/bookings" replace />;
}

export default function App() {
  return (
    <Routes>
      {/* Public website */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/search" element={<Search />} />
        <Route path="/stay/:id" element={<Stay />} />
        <Route path="/host" element={<BecomeHost />} />
        <Route path="/my-bookings" element={<MyBookings />} />
      </Route>
      <Route path="/login" element={<Login />} />
      <Route path="/pay/:id" element={<Pay />} />

      {/* Host & admin dashboard */}
      <Route path="/dashboard" element={<Protected><Layout /></Protected>}>
        <Route index element={<DashboardHome />} />
        <Route path="onboarding" element={<Onboarding />} />
        <Route path="bookings" element={<Bookings />} />
        <Route path="listings" element={<Listings />} />
        <Route path="listings/:id" element={<ListingEdit />} />
        <Route path="admin/hosts" element={<Protected admin><AdminHosts /></Protected>} />
        <Route path="admin/chats" element={<Protected admin><Conversations /></Protected>} />
        <Route path="admin/simulator" element={<Protected admin><Simulator /></Protected>} />
      </Route>

      {/* Old dashboard links */}
      <Route path="/bookings" element={<Navigate to="/dashboard/bookings" replace />} />
      <Route path="/listings" element={<Navigate to="/dashboard/listings" replace />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
