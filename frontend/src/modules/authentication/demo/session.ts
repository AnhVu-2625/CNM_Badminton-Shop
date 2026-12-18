import type { User } from "../../../types/index";

const sessionKey = "badminton-demo-session-v1";
const accountsKey = "badminton-demo-accounts-v1";
type Session = { token: string; user: User; expiresAt: number };
type Account = { user: User; passwordHash: string };
const seedUsers: User[] = [
  {
    id: 1,
    name: "Nguyễn Hoàng An",
    username: "admin",
    email: "admin@badminton.local",
    roles: ["ADMIN"],
    status: "active",
  },
  {
    id: 2,
    name: "Trần Minh Khoa",
    username: "staff",
    email: "staff@badminton.local",
    roles: ["EMPLOYEE"],
    status: "active",
  },
  {
    id: 4,
    name: "Nguyễn Minh Anh",
    username: "customer",
    email: "customer@badminton.local",
    phone: "0900000001",
    roles: ["CUSTOMER"],
    status: "active",
  },
];
function accounts(): Account[] {
  try {
    return JSON.parse(localStorage.getItem(accountsKey) || "[]");
  } catch {
    return [];
  }
}
function active(user: User) {
  try {
    const state = JSON.parse(
      localStorage.getItem("badminton-management-demo-v1") || "null",
    );
    const person = state?.people?.find(
      (p: { email: string }) =>
        p.email.toLowerCase() === user.email.toLowerCase(),
    );
    return !person || person.active;
  } catch {
    return true;
  }
}
async function hash(password: string) {
  const buffer = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(password),
  );
  return Array.from(new Uint8Array(buffer), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}
export function demoSession(): Session | null {
  try {
    const session = JSON.parse(
      localStorage.getItem(sessionKey) || "null",
    ) as Session | null;
    if (
      session?.token &&
      session.expiresAt > Date.now() &&
      session.user?.roles?.length &&
      active(session.user)
    )
      return session;
  } catch {
    /* Invalid or expired browser session. */
  }
  localStorage.removeItem(sessionKey);
  return null;
}
function createSession(user: User) {
  const session: Session = {
    token: "demo-" + crypto.randomUUID(),
    user,
    expiresAt: Date.now() + 8 * 60 * 60 * 1000,
  };
  localStorage.setItem(sessionKey, JSON.stringify(session));
  window.dispatchEvent(new Event("demo-auth-changed"));
  return session;
}
export function logoutDemo() {
  localStorage.removeItem(sessionKey);
  window.dispatchEvent(new Event("demo-auth-changed"));
}
export async function loginDemo(login: string, password: string) {
  const key = login.trim().toLowerCase();
  const seed = seedUsers.find(
    (u) => u.email.toLowerCase() === key || u.username === key,
  );
  const registered = accounts().find(
    (a) =>
      a.user.email.toLowerCase() === key ||
      a.user.username?.toLowerCase() === key,
  );
  const user = seed || registered?.user;
  const valid = seed
    ? password === "Password@123"
    : registered && (await hash(password)) === registered.passwordHash;
  if (!user || !valid)
    throw new Error("Tên đăng nhập hoặc mật khẩu không đúng.");
  if (!active(user))
    throw new Error("Tài khoản đã bị khóa. Vui lòng liên hệ Admin.");
  return createSession(user);
}
export async function registerDemo(data: {
  name: string;
  email: string;
  username?: string;
  phone?: string;
  password: string;
  password_confirmation: string;
}) {
  if (
    !data.name?.trim() ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email || "")
  )
    throw new Error("Vui lòng nhập họ tên và email hợp lệ.");
  if (
    !data.password ||
    data.password.length < 8 ||
    data.password !== data.password_confirmation
  )
    throw new Error("Mật khẩu tối thiểu 8 ký tự và xác nhận phải khớp.");
  const list = accounts(),
    email = data.email.trim().toLowerCase(),
    username = data.username?.trim().toLowerCase();
  if (
    [...seedUsers, ...list.map((a) => a.user)].some(
      (u) =>
        u.email.toLowerCase() === email ||
        (username && u.username === username),
    )
  )
    throw new Error("Email hoặc tên đăng nhập đã tồn tại.");
  const user: User = {
    id: Math.max(100, ...list.map((a) => a.user.id)) + 1,
    name: data.name.trim(),
    email,
    username,
    phone: data.phone,
    roles: ["CUSTOMER"],
    status: "active",
  };
  list.push({ user, passwordHash: await hash(data.password) });
  localStorage.setItem(accountsKey, JSON.stringify(list));
  return createSession(user);
}
export function demoHome(user: User) {
  return user.roles.includes("ADMIN")
    ? "/admin"
    : user.roles.includes("EMPLOYEE")
      ? "/employee"
      : "/";
}
