import { Pool, type QueryResultRow } from "pg";

// Vercel/Neon inject the connection string under several names; resolve it.
function getConnectionString(): string | undefined {
  const env = process.env;
  const explicit =
    env.DATABASE_URL || env.POSTGRES_URL || env.DATABASE_URL_UNPOOLED || env.POSTGRES_URL_NON_POOLING;
  if (explicit) return explicit;
  const candidates = Object.entries(env).filter(
    ([key, value]) => typeof value === "string" && /_URL$/.test(key) && /^postgres(ql)?:\/\//.test(value),
  ) as Array<[string, string]>;
  const pooled = candidates.find(([key]) => !/UNPOOLED|NON_POOLING|NO_SSL|PRISMA/i.test(key));
  return (pooled ?? candidates[0])?.[1];
}

export function isDatabaseConfigured(): boolean {
  return Boolean(getConnectionString());
}

function useSsl(cs: string): boolean {
  const flag = process.env.DATABASE_SSL;
  if (flag === "true") return true;
  if (flag === "false") return false;
  return !/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(cs);
}

let pool: Pool | null = null;
let schemaReady: Promise<void> | null = null;

function getPool(): Pool {
  if (pool) return pool;
  const cs = getConnectionString();
  if (!cs) throw new Error("DATABASE_URL is not set");
  pool = new Pool({
    connectionString: cs,
    ssl: useSsl(cs) ? { rejectUnauthorized: false } : undefined,
    max: 3,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 10_000,
  });
  return pool;
}

export const SCHEMA = `
CREATE TABLE IF NOT EXISTS leads (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name              text,
  phone             text,
  phone_norm        text,
  email             text,
  business_name     text,
  vertical          text,
  source            text NOT NULL DEFAULT 'form',
  utm_source        text,
  utm_medium        text,
  utm_campaign      text,
  sub_ref           text,
  visitor_id        text,
  consent_marketing boolean NOT NULL DEFAULT false,
  consent_text      text,
  consent_at        timestamptz,
  status            text NOT NULL DEFAULT 'new',
  score             int,
  needs             text,
  calc              jsonb,
  notes             text,
  signup_clicked_at timestamptz,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS leads_phone_norm_uq ON leads (phone_norm) WHERE phone_norm IS NOT NULL;
CREATE INDEX IF NOT EXISTS leads_created_idx ON leads (created_at DESC);

CREATE TABLE IF NOT EXISTS conversations (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  visitor_id  text,
  lead_id     uuid REFERENCES leads(id) ON DELETE SET NULL,
  vertical    text,
  transcript  jsonb NOT NULL DEFAULT '[]'::jsonb,
  turns       int NOT NULL DEFAULT 0,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS conversations_updated_idx ON conversations (updated_at DESC);

CREATE TABLE IF NOT EXISTS events (
  id          bigserial PRIMARY KEY,
  type        text NOT NULL,
  visitor_id  text,
  lead_id     uuid,
  path        text,
  vertical    text,
  utm_source  text,
  utm_campaign text,
  meta        jsonb,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS events_type_created_idx ON events (type, created_at DESC);

CREATE TABLE IF NOT EXISTS prospects (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  dedupe_key      text NOT NULL UNIQUE,
  business_name   text NOT NULL,
  vertical        text,
  city            text,
  website         text,
  contact_phone   text,
  contact_email   text,
  contact_url     text,
  evidence_url    text,
  evidence_text   text,
  score           int NOT NULL DEFAULT 0,
  reason          text,
  status          text NOT NULL DEFAULT 'new',
  draft_message   text,
  found_query     text,
  contacted_at    timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS prospects_score_idx ON prospects (status, score DESC);

CREATE TABLE IF NOT EXISTS finder_runs (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vertical    text,
  query       text,
  found       int NOT NULL DEFAULT 0,
  added       int NOT NULL DEFAULT 0,
  error       text,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS optouts (
  contact     text PRIMARY KEY,
  source      text,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS deals (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id               uuid REFERENCES leads(id) ON DELETE SET NULL,
  plan                  text NOT NULL,
  monthly_amount        numeric NOT NULL,
  first_commission      numeric NOT NULL,
  recurring_commission  numeric NOT NULL,
  status                text NOT NULL DEFAULT 'active',
  started_at            date NOT NULL DEFAULT current_date,
  cancelled_at          date,
  created_at            timestamptz NOT NULL DEFAULT now()
);
`;

function ensureSchema(): Promise<void> {
  if (!schemaReady) {
    schemaReady = getPool()
      .query(SCHEMA)
      .then(() => undefined)
      .catch((err) => {
        schemaReady = null;
        throw err;
      });
  }
  return schemaReady;
}

export async function q<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  await ensureSchema();
  const { rows } = await getPool().query<T>(text, params);
  return rows;
}

// ---------- helpers ----------

/** Normalize an Israeli phone number to 972XXXXXXXXX (digits only). */
export function normalizePhone(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let d = raw.replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.startsWith("0")) d = "972" + d.slice(1);
  if (d.length < 9 || d.length > 15) return null;
  return d;
}

export function normalizeEmail(raw: string | null | undefined): string | null {
  const e = raw?.trim().toLowerCase();
  return e && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e) ? e : null;
}

export async function isOptedOut(...contacts: Array<string | null | undefined>): Promise<boolean> {
  const list = contacts.filter((c): c is string => Boolean(c));
  if (list.length === 0) return false;
  const rows = await q<{ n: number }>(
    "SELECT count(*)::int AS n FROM optouts WHERE contact = ANY($1)",
    [list],
  );
  return (rows[0]?.n ?? 0) > 0;
}
