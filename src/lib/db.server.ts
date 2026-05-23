import { neon } from "@neondatabase/serverless";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL is not set");
}

export const sql = neon(connectionString);

let schemaReady: Promise<void> | null = null;

export function ensureSchema(): Promise<void> {
  if (!schemaReady) {
    schemaReady = (async () => {
      await sql`
        CREATE TABLE IF NOT EXISTS users (
          id BIGSERIAL PRIMARY KEY,
          username TEXT UNIQUE NOT NULL,
          email TEXT UNIQUE NOT NULL,
          phone_number TEXT UNIQUE NOT NULL,
          password_hash TEXT NOT NULL,
          terms_accepted BOOLEAN NOT NULL DEFAULT FALSE,
          balance NUMERIC(18, 2) NOT NULL DEFAULT 0,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;
      await sql`CREATE INDEX IF NOT EXISTS users_email_idx ON users(email)`;
      await sql`CREATE INDEX IF NOT EXISTS users_username_idx ON users(username)`;
      await sql`CREATE INDEX IF NOT EXISTS users_phone_idx ON users(phone_number)`;
    })().catch((e) => {
      schemaReady = null;
      throw e;
    });
  }
  return schemaReady;
}

export interface UserRow {
  id: number;
  username: string;
  email: string;
  phone_number: string;
  password_hash: string;
  terms_accepted: boolean;
  balance: string;
  created_at: string;
  updated_at: string;
}
