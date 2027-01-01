export type UserRole = "player" | "admin";

/** Operator gate for Admin chrome. The API still enforces the same role. */
export function canAccessAdmin(
  user: { role?: string | null } | null | undefined
): boolean {
  return user?.role === "admin";
}
