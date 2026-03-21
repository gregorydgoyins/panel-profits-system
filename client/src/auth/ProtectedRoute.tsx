import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function ProtectedRoute({ children }: any) {
  const { session, loading } = useAuth();

  if (loading) return <div style={{ padding: "2rem", color: "#0094ff" }}>Loading...</div>;

  if (!session) return <Navigate to="/login" replace />;

  return children;
}
