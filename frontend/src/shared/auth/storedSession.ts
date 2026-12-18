import type { User } from "../../types/index";

export function isSessionUser(value: unknown): value is User {
  if (!value || typeof value !== "object") return false;
  const user = value as Partial<User>;
  return (
    Number.isInteger(user.id) && Number(user.id) > 0 &&
    typeof user.name === "string" && typeof user.email === "string" &&
    Array.isArray(user.roles) &&
    user.roles.every((role) => ["ADMIN", "EMPLOYEE", "CUSTOMER"].includes(role))
  );
}

export function readStoredSession(): { user: User; token: string } | null {
  try {
    const token = localStorage.getItem("token");
    const user: unknown = JSON.parse(localStorage.getItem("user") || "null");
    if (token?.trim() && isSessionUser(user)) return { token, user };
  } catch {
    // Old or damaged cache is not a usable authenticated session.
  }
  try {
    localStorage.removeItem("user");
    localStorage.removeItem("token");
  } catch {
    // Keep the public shop usable when browser storage is unavailable.
  }
  return null;
}
