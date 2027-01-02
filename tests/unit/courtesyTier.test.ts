import { RoboChimpBit } from '@oldschoolgg/toolkit';
import { describe, expect, test } from 'vitest';

import { PerkTier } from '@/lib/constants.js';
import { getCourtesyTier } from '@/lib/perkTiers.js';

const nobody = {
	isContributor: false,
	isModOrAdmin: false,
	isWikiContrib: false,
	isTrusted: false,
	bitfield: []
} as unknown as MUser;

describe('courtesy tiers', () => {
	test('come from roles set only in RoboChimp', () => {
		expect(getCourtesyTier(nobody)).toBe(PerkTier.Zero);
		expect(getCourtesyTier(nobody, [RoboChimpBit.Trusted])).toBe(PerkTier.Three);
		expect(getCourtesyTier(nobody, [RoboChimpBit.Moderator])).toBe(PerkTier.Four);
	});
});
