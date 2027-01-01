import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { useUserStore } from "../../store/useUserStore";
import { canAccessAdmin } from "../../utils/adminAccess";

export default function RequireAdmin({ children }: { children: ReactNode }) {
  const user = useUserStore((state) => state.user);
  const sessionStatus = useUserStore((state) => state.sessionStatus);

  if (sessionStatus === "booting") return null;
  if (!canAccessAdmin(user)) return <Navigate to="/" replace />;
  return children;
}
