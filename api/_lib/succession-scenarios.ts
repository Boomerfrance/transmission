import { sql } from 'drizzle-orm'
import { db } from './db.js'

let tableReady = false

/** Create the additive snapshot table on first use; no new Vercel function is needed. */
export async function ensureSuccessionScenarioTable() {
  if (tableReady) return
  await db.execute(sql`CREATE TABLE IF NOT EXISTS succession_scenarios (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    family_id uuid NOT NULL REFERENCES families(id) ON DELETE CASCADE,
    created_by uuid REFERENCES users(id) ON DELETE SET NULL,
    name varchar(100) NOT NULL,
    snapshot jsonb NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
  )`)
  await db.execute(sql`CREATE INDEX IF NOT EXISTS succession_scenarios_family_created_idx
    ON succession_scenarios (family_id, created_at DESC)`)
  tableReady = true
}
