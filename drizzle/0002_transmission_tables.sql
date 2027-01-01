-- Add tables for the fiscal schedule, notary share links, one-shot dossier
-- purchase and transmission timeline. Idempotent additive script: confirm the
-- target database before applying it.

CREATE TABLE IF NOT EXISTS echeancier_declarations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id uuid NOT NULL UNIQUE REFERENCES families(id) ON DELETE CASCADE,
  date_dece timestamp NOT NULL,
  date_declaration_limite timestamp NOT NULL,
  status varchar(50) NOT NULL DEFAULT 'en_cours',
  declaree_at timestamp,
  declaree_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamp NOT NULL DEFAULT now(),
  updated_at timestamp NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS echeancier_reminders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  declaration_id uuid NOT NULL REFERENCES echeancier_declarations(id) ON DELETE CASCADE,
  family_member_id uuid REFERENCES family_members(id) ON DELETE SET NULL,
  title varchar(500) NOT NULL,
  description text,
  due_at timestamp,
  is_completed boolean NOT NULL DEFAULT false,
  completed_at timestamp,
  completed_by uuid REFERENCES users(id) ON DELETE SET NULL,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamp NOT NULL DEFAULT now(),
  updated_at timestamp NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS dossier_share_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id uuid NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  token varchar(255) NOT NULL UNIQUE,
  title varchar(255),
  expires_at timestamp,
  access_count integer NOT NULL DEFAULT 0,
  last_accessed_at timestamp,
  created_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamp NOT NULL DEFAULT now(),
  updated_at timestamp NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS dossier_purchases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id uuid NOT NULL UNIQUE REFERENCES families(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE SET NULL,
  stripe_payment_intent_id varchar(255) NOT NULL UNIQUE,
  amount_cents integer NOT NULL,
  currency varchar(10) NOT NULL DEFAULT 'eur',
  status varchar(50) NOT NULL DEFAULT 'pending',
  paid_at timestamp,
  created_at timestamp NOT NULL DEFAULT now(),
  updated_at timestamp NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS transmission_gifts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id uuid NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  beneficiary_name varchar(150) NOT NULL,
  gift_date date NOT NULL,
  montant integer NOT NULL,
  droits_payes integer NOT NULL DEFAULT 0,
  created_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamp NOT NULL DEFAULT now(),
  updated_at timestamp NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS transmission_gifts_family_id_idx
  ON transmission_gifts (family_id);

CREATE INDEX IF NOT EXISTS dossier_share_links_family_id_idx
  ON dossier_share_links (family_id);
