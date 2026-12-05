import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./lib/auth";
import Layout from "./components/Layout";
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
  if (admin && role !== "admin") return <Navigate to="/" replace />;
  return <>{children}</>;
}

function Home() {
  const { role, host } = useAuth();
  if (role === "admin") return <Navigate to="/bookings" replace />;
  if (!host) return <Navigate to="/onboarding" replace />;
  return <Navigate to="/bookings" replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/pay/:id" element={<Pay />} />
      <Route element={<Protected><Layout /></Protected>}>
        <Route path="/" element={<Home />} />
        <Route path="/onboarding" element={<Onboarding />} />
        <Route path="/bookings" element={<Bookings />} />
        <Route path="/listings" element={<Listings />} />
        <Route path="/listings/:id" element={<ListingEdit />} />
        <Route path="/admin/hosts" element={<Protected admin><AdminHosts /></Protected>} />
        <Route path="/admin/chats" element={<Protected admin><Conversations /></Protected>} />
        <Route path="/admin/simulator" element={<Protected admin><Simulator /></Protected>} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
