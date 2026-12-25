-- Add a stable relationship anchor for shared family trees.
-- Apply only after confirming the target database. This script is idempotent.
ALTER TABLE families
  ADD COLUMN IF NOT EXISTS reference_person_name varchar(255) NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS reference_person_needs_review boolean NOT NULL DEFAULT false;

UPDATE families AS family
SET reference_person_name = COALESCE(
  (
    SELECT (
      SELECT reference_user.name
      FROM users AS reference_user
      WHERE reference_user.id = transfer.actor_id
    )
    FROM family_activity AS transfer
    WHERE transfer.family_id = family.id
      AND transfer.action = 'transferred'
      AND transfer.entity_type = 'ownership'
    ORDER BY transfer.created_at ASC, transfer.id ASC
    LIMIT 1
  ),
  (
    SELECT current_owner.name
    FROM users AS current_owner
    WHERE current_owner.id = family.owner_id
  ),
  'Personne de référence'
),
reference_person_needs_review = EXISTS (
  SELECT 1
  FROM family_activity AS transfer
  WHERE transfer.family_id = family.id
    AND transfer.action = 'transferred'
    AND transfer.entity_type = 'ownership'
)
OR EXISTS (
  SELECT 1
  FROM family_activity AS member_change
  WHERE member_change.family_id = family.id
    AND member_change.entity_type = 'family_member'
    AND (
      member_change.actor_id IS NULL
      OR member_change.actor_id <> COALESCE(
        (
          SELECT transfer.actor_id
          FROM family_activity AS transfer
          WHERE transfer.family_id = family.id
            AND transfer.action = 'transferred'
            AND transfer.entity_type = 'ownership'
          ORDER BY transfer.created_at ASC, transfer.id ASC
          LIMIT 1
        ),
        family.owner_id
      )
    )
)
WHERE family.reference_person_name = '';
