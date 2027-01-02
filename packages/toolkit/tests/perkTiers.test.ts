import { describe, expect, test } from 'vitest';

import {
	getCyrTripBonus,
	getPerkTierDetails,
	getPerkTierDisplay,
	getPerkTierEx,
	PerkTier,
	premiumPerkTier,
	RoboChimpBit,
	Time,
	toPremiumEntitlements
} from '../src/index.js';

describe('perk tiers', () => {
	test('formats multiple paid tiers', () => {
		expect(getPerkTierDisplay({ patreonBits: [RoboChimpBit.CyrTier3, RoboChimpBit.MagnaTier3] })).toBe(
			'Cyr Tier 3, Magna Tier 3'
		);
		expect(getPerkTierDisplay({ patreonBits: [RoboChimpBit.MagnaTier1, RoboChimpBit.CyrTier1] })).toBe(
			'Cyr Tier 1, Magna Tier 1'
		);
	});

	test('formats courtesy and empty tiers', () => {
		expect(getPerkTierDisplay({ patreonBits: [] }, { courtesyTier: PerkTier.Four })).toBe(
			'**Courtesy** __Tier 3__'
		);
		expect(getPerkTierDisplay({ patreonBits: [] })).toBe('None');
	});

	test('uses highest unexpired premium tier', () => {
		const now = 1000;
		const input = {
			patreonBits: [RoboChimpBit.MagnaTier1],
			premiumEntitlements: [{ tier: 5, expiry: now + 10_000 }]
		};

		expect(getPerkTierEx(input, { now })).toBe(PerkTier.Five);
		expect(getPerkTierDisplay(input, { now })).toBe('Temporary: **Tier 4** (Expires: <t:11:R>)');
	});

	test('formats multiple unexpired premium tier entitlements', () => {
		const now = 1000;
		const input = {
			patreonBits: [],
			premiumEntitlements: [
				{ tier: 3, expiry: now + 20_000 },
				{ tier: 5, expiry: now + 10_000 },
				{ tier: 7, expiry: now - 1 }
			]
		};

		expect(getPerkTierEx(input, { now })).toBe(PerkTier.Five);
		expect(getPerkTierDisplay(input, { now })).toBe(
			'Temporary: **Tier 4** (Expires: <t:11:R>), Temporary: Tier 2 (Expires: <t:21:R>)'
		);
	});

	test('ignores expired premium tier', () => {
		const now = 1000;
		expect(
			getPerkTierEx(
				{
					patreonBits: [RoboChimpBit.MagnaTier1],
					premiumEntitlements: [{ tier: 5, expiry: now - 1 }]
				},
				{ now }
			)
		).toBe(PerkTier.Two);
	});

	test('maps stored premium tier numbers to perk tiers', () => {
		expect(premiumPerkTier(0, true)).toBe(PerkTier.CyrTierZero);
		expect(premiumPerkTier(7, true)).toBe(PerkTier.Seven);
		expect(premiumPerkTier(1, false)).toBe(PerkTier.Two);
		expect(premiumPerkTier(0, false)).toBe(PerkTier.Zero);
	});

	test('a Cyr tier 0 premium grant beats having no tier', () => {
		const premiumEntitlements = toPremiumEntitlements([{ tier: 0, is_cyr: true, expires_at: new Date(5000) }]);
		expect(getPerkTierEx({ patreonBits: [], premiumEntitlements }, { now: 1000 })).toBeGreaterThan(PerkTier.Zero);
	});

	test('returns entitlement details', () => {
		const details = getPerkTierDetails({ patreonBits: [RoboChimpBit.CyrTier3] });
		expect(details).toEqual([
			{
				tier: PerkTier.Four,
				source: 'patreon',
				beneficiary: 'cyr',
				bit: RoboChimpBit.CyrTier3,
				patronTier: 3
			}
		]);
	});

	test('computes cyr trip bonus from paid bits', () => {
		expect(getCyrTripBonus([RoboChimpBit.CyrTier0])).toBe(Time.Minute * 3);
		expect(getCyrTripBonus([RoboChimpBit.CyrTier1])).toBe(Time.Minute * 7);
		expect(getCyrTripBonus([RoboChimpBit.CyrTier2])).toBe(Time.Minute * 11);
		expect(getCyrTripBonus([RoboChimpBit.CyrTier3])).toBe(Time.Minute * 16);
		expect(getCyrTripBonus([])).toBe(0);
		expect(getCyrTripBonus([RoboChimpBit.HasEverBeenPatron, RoboChimpBit.CyrsOriginalPatrons])).toBe(0);
		expect(getCyrTripBonus([RoboChimpBit.CyrTier0, RoboChimpBit.CyrsOriginalPatrons])).toBe(Time.Minute * 5);
	});
});
