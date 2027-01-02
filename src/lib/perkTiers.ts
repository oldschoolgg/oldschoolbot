import {
	getPerkTierDetails,
	getPerkTierEx,
	getPerkTierDisplay as getSharedPerkDisplay,
	type PerkTierEntitlement,
	Time,
	toPremiumEntitlements
} from '@oldschoolgg/toolkit';
import { LRUCache } from 'lru-cache';

import { BitField, PerkTier } from '@/lib/constants.js';
import type { RobochimpUser } from '@/lib/roboChimp.js';

type PerkTierHotCacheEntry = {
	tier: number;
	expires: number;
};
const PerkTierHotTTL = Time.Hour * 2;

const perkTierHotCache = new LRUCache<string, PerkTierHotCacheEntry>({
	max: 10_000,
	ttl: Time.Minute * 60,
	updateAgeOnGet: false
});

export function setHotCache(userId: string, tier: number, expiresAt = Number.POSITIVE_INFINITY) {
	perkTierHotCache.set(userId, { tier, expires: Math.min(Date.now() + PerkTierHotTTL, expiresAt) });
}

export function getPerkTierCached(userId: string) {
	const tierCacheEntry = perkTierHotCache.get(userId);
	if (tierCacheEntry) {
		return tierCacheEntry.tier;
	}
	return null;
}

export function getCourtesyTier(user: MUser): PerkTier {
	const tiers: number[] = [];
	if (user.isContributor || user.isModOrAdmin || user.isWikiContrib) {
		tiers.push(PerkTier.Four);
	} else if (user.isTrusted) {
		tiers.push(PerkTier.Three);
	}
	if (
		user.bitfield.includes(BitField.HasPermanentTierOne) ||
		user.bitfield.includes(BitField.BothBotsMaxedFreeTierOnePerks)
	) {
		tiers.push(PerkTier.Two);
	}
	return Math.max(...tiers, PerkTier.Zero) as PerkTier;
}

/**
 * Old free perks, left over in the bot bitfield by long-gone code. They no longer grant anything;
 * they only decide which tier `legacyPerks.ts` offers free weeks of.
 */
export function getExpiredLegacyTier(user: MUser): PerkTier {
	const bitfield = user.bitfield;
	if (bitfield.includes(BitField.PatronTier6)) return PerkTier.Seven;
	if (bitfield.includes(BitField.PatronTier5)) return PerkTier.Six;
	if (bitfield.includes(BitField.PatronTier4)) return PerkTier.Five;
	if (bitfield.includes(BitField.PatronTier3)) return PerkTier.Four;
	if (bitfield.includes(BitField.PatronTier2)) return PerkTier.Three;
	if (bitfield.includes(BitField.PatronTier1)) return PerkTier.Two;
	return PerkTier.Zero;
}

function userPerkInput(roboUser: RobochimpUser, patreonBits: number[] = roboUser.bits) {
	return {
		patreonBits,
		premiumEntitlements: toPremiumEntitlements(roboUser.premium_time)
	};
}

export function getMUserPerkDetails(
	user: MUser,
	roboUser: RobochimpUser,
	patreonBits?: number[]
): PerkTierEntitlement[] {
	return getPerkTierDetails(userPerkInput(roboUser, patreonBits), {
		courtesyTier: getCourtesyTier(user)
	});
}

export function getMUserPerkDisplay(user: MUser, roboUser: RobochimpUser, patreonBits?: number[]): string {
	return getSharedPerkDisplay(userPerkInput(roboUser, patreonBits), {
		courtesyTier: getCourtesyTier(user)
	});
}

export async function getUsersPerkTier({
	user,
	forceNoCache
}: {
	user: MUser;
	forceNoCache?: boolean;
}): Promise<PerkTier> {
	if (!forceNoCache) {
		const tierCacheEntry = perkTierHotCache.get(user.id);
		if (tierCacheEntry && tierCacheEntry.expires > Date.now()) {
			return tierCacheEntry.tier as PerkTier;
		}
		const redisCacheEntry = await Cache.getPerkTier(user.id);
		if (redisCacheEntry) {
			setHotCache(user.id, redisCacheEntry);
			return redisCacheEntry as PerkTier;
		}
	}

	const options = { courtesyTier: getCourtesyTier(user) };
	const roboChimpUser = await Cache.getRoboChimpUser(user.id);
	const input = userPerkInput(roboChimpUser);
	const tier = getPerkTierEx(input, options);

	// Don't keep a tier cached past the moment any of its premium time runs out.
	const expiresAt = Math.min(
		...input.premiumEntitlements.map(premium => premium.expiry.getTime()).filter(expiry => expiry > Date.now())
	);
	setHotCache(user.id, tier, expiresAt);
	await Cache.setPerkTier(user.id, tier, expiresAt);
	return tier;
}
