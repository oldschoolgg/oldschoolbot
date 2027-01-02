import { formatDuration, PerkTier, premiumPerkTier, Time } from '@oldschoolgg/toolkit';
import type { Prisma } from '@prisma/robochimp';

type PremiumTimeClient = typeof roboChimpClient | Prisma.TransactionClient;

export type PremiumTimeGrant = {
	tier: number;
	isCyr: boolean;
	timeMs: number;
	expiresAt: Date;
};

/** `tier` is the Patreon tier number: Magna 1-6, Cyr 0-7. */
export function validatePremiumTimeGrant(timeMs: number, tier: number, isCyr: boolean) {
	return premiumPerkTier(tier, isCyr) !== PerkTier.Zero && timeMs >= Time.Second && timeMs <= Time.Year * 3;
}

/**
 * Adds time to a user's (tier, isCyr) balance in one atomic statement. Matching grants stack;
 * different tiers run side by side. Call `globalClient.fetchRUser` afterwards to refresh caches.
 */
export async function grantPremiumTime({
	client = roboChimpClient,
	userID,
	timeMs,
	tier,
	isCyr = false
}: {
	client?: PremiumTimeClient;
	userID: bigint;
	timeMs: number;
	tier: number;
	isCyr?: boolean;
}): Promise<PremiumTimeGrant> {
	if (!validatePremiumTimeGrant(timeMs, tier, isCyr)) {
		throw new Error('Invalid temporary premium grant.');
	}

	const seconds = timeMs / Time.Second;
	const [row] = await client.$queryRaw<{ expires_at: Date }[]>`
		INSERT INTO premium_time AS p (user_id, tier, is_cyr, expires_at)
		VALUES (${userID}, ${tier}::smallint, ${isCyr}, now() + make_interval(secs => ${seconds}::double precision))
		ON CONFLICT (user_id, tier, is_cyr)
		DO UPDATE SET expires_at = GREATEST(p.expires_at, now()) + make_interval(secs => ${seconds}::double precision)
		RETURNING expires_at`;

	return { tier, isCyr, timeMs, expiresAt: row.expires_at };
}

export function formatPremiumTimeGrant(grant: PremiumTimeGrant) {
	return `${formatDuration(grant.timeMs)} of ${grant.isCyr ? 'Cyr' : 'Magna'} Tier ${grant.tier}`;
}
