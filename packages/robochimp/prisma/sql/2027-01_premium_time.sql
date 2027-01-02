-- Run once against the shared RoboChimp database, BEFORE starting the new RoboChimp/OSB/BSO code.
-- Stop RoboChimp first so no premium grants land between the copy and the switch. Safe to re-run.
-- Do not `prisma db push` the RoboChimp schema instead: this only adds, a push can drop.
BEGIN;

CREATE TABLE IF NOT EXISTS premium_time (
	user_id    BIGINT         NOT NULL,
	tier       SMALLINT       NOT NULL,
	is_cyr     BOOLEAN        NOT NULL,
	expires_at TIMESTAMPTZ(3) NOT NULL,
	CONSTRAINT premium_time_pkey PRIMARY KEY (user_id, tier, is_cyr),
	CONSTRAINT premium_time_user_id_fkey FOREIGN KEY (user_id)
		REFERENCES "user" (id) ON DELETE CASCADE ON UPDATE CASCADE,
	CONSTRAINT premium_time_tier_check CHECK (
		(is_cyr AND tier BETWEEN 0 AND 7) OR (NOT is_cyr AND tier BETWEEN 1 AND 6)
	)
);

ALTER TABLE "user" ADD COLUMN IF NOT EXISTS legacy_extensions_used SMALLINT NOT NULL DEFAULT 0;
ALTER TABLE "user" DROP CONSTRAINT IF EXISTS user_legacy_extensions_used_check;
ALTER TABLE "user" ADD CONSTRAINT user_legacy_extensions_used_check
	CHECK (legacy_extensions_used BETWEEN 0 AND 3);

-- Carry over premium time that is still running.
-- The old column held a PerkTier (patron tier + 1). Old Cyr tiers 6 and 7 both stored 7, so both become 6.
-- Non-Cyr PerkTier 1 was the retired booster tier, and is not carried over.
INSERT INTO premium_time AS p (user_id, tier, is_cyr, expires_at)
SELECT
	id,
	premium_balance_tier - 1,
	COALESCE(premium_balance_is_cyr, FALSE),
	to_timestamp(premium_balance_expiry_date / 1000.0)
FROM "user"
WHERE premium_balance_expiry_date > EXTRACT(EPOCH FROM now()) * 1000
	AND premium_balance_tier BETWEEN 1 AND 7
	AND (premium_balance_is_cyr IS TRUE OR premium_balance_tier >= 2)
ON CONFLICT (user_id, tier, is_cyr)
DO UPDATE SET expires_at = GREATEST(p.expires_at, EXCLUDED.expires_at);

COMMIT;
