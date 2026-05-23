import { createServerFn } from "@tanstack/react-start";
import { useSession } from "@tanstack/react-start/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { ensureSchema, sql, type UserRow } from "./db.server";
import { getSessionConfig, type SessionData } from "./session.server";

const signupSchema = z
  .object({
    username: z
      .string()
      .trim()
      .min(3, "Username must be at least 3 characters")
      .max(32, "Username too long")
      .regex(/^[a-zA-Z0-9_]+$/, "Only letters, numbers, underscores"),
    email: z.string().trim().toLowerCase().email("Invalid email").max(255),
    phoneNumber: z
      .string()
      .trim()
      .min(7, "Phone number too short")
      .max(20)
      .regex(/^\+?[0-9\s\-()]+$/, "Invalid phone number"),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(128)
      .regex(/[A-Z]/, "Must contain an uppercase letter")
      .regex(/[a-z]/, "Must contain a lowercase letter")
      .regex(/[0-9]/, "Must contain a number"),
    confirmPassword: z.string(),
    termsAccepted: z.literal(true, {
      message: "You must accept the terms",
    }),
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });

const loginSchema = z.object({
  identifier: z.string().trim().min(1, "Required").max(255),
  password: z.string().min(1, "Required").max(128),
});

function publicUser(u: UserRow) {
  return {
    id: u.id,
    username: u.username,
    email: u.email,
    phoneNumber: u.phone_number,
    balance: Number(u.balance),
    createdAt: u.created_at,
  };
}

export const signup = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => signupSchema.parse(d))
  .handler(async ({ data }) => {
    await ensureSchema();

    const normEmail = data.email;
    const normPhone = data.phoneNumber.replace(/\s/g, "");

    const existing = (await sql`
      SELECT username, email, phone_number FROM users
      WHERE username = ${data.username}
         OR email = ${normEmail}
         OR phone_number = ${normPhone}
      LIMIT 1
    `) as Array<Pick<UserRow, "username" | "email" | "phone_number">>;

    if (existing.length > 0) {
      const e = existing[0];
      if (e.username === data.username) throw new Error("Username already taken");
      if (e.email === normEmail) throw new Error("Email already registered");
      if (e.phone_number === normPhone) throw new Error("Phone number already registered");
      throw new Error("Account already exists");
    }

    const hash = await bcrypt.hash(data.password, 10);

    const rows = (await sql`
      INSERT INTO users (username, email, phone_number, password_hash, terms_accepted, balance)
      VALUES (${data.username}, ${normEmail}, ${normPhone}, ${hash}, ${data.termsAccepted}, 10000.00)
      RETURNING *
    `) as UserRow[];

    const user = rows[0];

    const session = await useSession<SessionData>(getSessionConfig());
    await session.update({ userId: user.id });

    return { user: publicUser(user) };
  });

export const login = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => loginSchema.parse(d))
  .handler(async ({ data }) => {
    await ensureSchema();

    const id = data.identifier.trim();
    const isEmail = id.includes("@");
    const normPhone = id.replace(/\s/g, "");
    const lowerEmail = id.toLowerCase();

    const rows = isEmail
      ? ((await sql`SELECT * FROM users WHERE email = ${lowerEmail} LIMIT 1`) as UserRow[])
      : ((await sql`
          SELECT * FROM users
          WHERE username = ${id} OR phone_number = ${normPhone}
          LIMIT 1
        `) as UserRow[]);

    const user = rows[0];
    if (!user) throw new Error("Invalid credentials");

    const ok = await bcrypt.compare(data.password, user.password_hash);
    if (!ok) throw new Error("Invalid credentials");

    const session = await useSession<SessionData>(getSessionConfig());
    await session.update({ userId: user.id });

    return { user: publicUser(user) };
  });

export const logout = createServerFn({ method: "POST" }).handler(async () => {
  const session = await useSession<SessionData>(getSessionConfig());
  await session.clear();
  return { success: true };
});

export const me = createServerFn({ method: "GET" }).handler(async () => {
  try {
    await ensureSchema();
    const session = await useSession<SessionData>(getSessionConfig());
    const userId = session.data.userId;
    if (!userId) return { user: null };

    const rows = (await sql`
      SELECT * FROM users WHERE id = ${userId} LIMIT 1
    `) as UserRow[];

    if (rows.length === 0) {
      await session.clear();
      return { user: null };
    }
    return { user: publicUser(rows[0]) };
  } catch (e) {
    console.error("me() failed:", e);
    return { user: null };
  }
});

export type PublicUser = ReturnType<typeof publicUser>;
