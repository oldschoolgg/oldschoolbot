import { formatDuration, Time, toPremiumEntitlements } from '@oldschoolgg/toolkit';

import { grantPremiumTime } from '@/lib/premiumTime.js';
import { cyrTiers, hasCyrPerkTier, type PatronTier } from '@/util.js';

type GiftTier = { tier: PatronTier; duration: number };

function startOfMonth(now: number) {
	const date = new Date(now);
	return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1);
}

function getGiftTier(user: {
	bits: number[];
	premium_time: Parameters<typeof toPremiumEntitlements>[0];
}): GiftTier | null {
	const perkInput = {
		patreonBits: user.bits,
		premiumEntitlements: toPremiumEntitlements(user.premium_time)
	};
	const cyrTier2 = cyrTiers.find(tier => tier.number === 2);
	const cyrTier3 = cyrTiers.find(tier => tier.number === 3);
	const cyrTier4 = cyrTiers.find(tier => tier.number === 4);
	const cyrTier5 = cyrTiers.find(tier => tier.number === 5);
	const cyrTier6 = cyrTiers.find(tier => tier.number === 6);
	if (!cyrTier2 || !cyrTier3 || !cyrTier4 || !cyrTier5 || !cyrTier6) return null;

	let duration = Time.Week;
	let tier: PatronTier | null = null;
	if (hasCyrPerkTier(perkInput, cyrTier4.perkTier)) {
		tier = cyrTier2;
	}
	if (hasCyrPerkTier(perkInput, cyrTier5.perkTier)) {
		tier = cyrTier3;
		if (hasCyrPerkTier(perkInput, cyrTier6.perkTier)) {
			duration = Time.Day * 14;
		}
	}

	return tier ? { tier, duration } : null;
}

export const perksCommand = defineCommand({
	name: 'perks',
	description: 'Perk commands.',
	options: [
		{
			type: 'Subcommand',
			name: 'donate_tier',
			description: 'Donate temporary patron time to a user.',
			options: [
				{
					type: 'User',
					name: 'user',
					description: 'The user to donate patron time to.',
					required: true
				}
			]
		}
	],
	run: async ({ options, user, interaction }) => {
		if (options.donate_tier) {
			const donor = await roboChimpClient.user.findUniqueOrThrow({
				where: {
					id: user.id
				},
				select: {
					bits: true,
					premium_time: true,
					last_patreon_gift: true
				}
			});
			const giftTier = getGiftTier(donor);

			if (!giftTier) {
				return 'You need Cyr Tier 4 or higher to gift perk time.';
			}

			const alreadyGifted =
				'You have already donated patron time this month. You can donate again on the 1st of next month.';
			if (donor.last_patreon_gift !== null && Number(donor.last_patreon_gift) >= startOfMonth(Date.now())) {
				return alreadyGifted;
			}

			const targetUser = await globalClient.fetchRUser(options.donate_tier.user.user.id);
			// A lower tier would only run out unused underneath their higher one.
			if (targetUser.premiumEntitlements.some(premium => premium.tier > giftTier.tier.perkTier)) {
				return "They've already got a fancier tier running, so this gift would go to waste!";
			}

			const label = `Cyr Tier ${giftTier.tier.number}`;
			await interaction.confirmation(
				`Donate ${formatDuration(giftTier.duration)} of ${label} perks to ${targetUser.mention}? This uses your monthly Patreon gift, it will reset on the 1st.`
			);

			// The gift is marked used first, in the same transaction, so confirming twice can't send two.
			const grant = await roboChimpClient.$transaction(async tx => {
				const now = Date.now();
				const { count } = await tx.user.updateMany({
					where: {
						id: user.id,
						OR: [{ last_patreon_gift: null }, { last_patreon_gift: { lt: startOfMonth(now) } }]
					},
					data: {
						last_patreon_gift: now
					}
				});
				if (count === 0) return null;
				return grantPremiumTime({
					client: tx,
					userID: targetUser.id,
					timeMs: giftTier.duration,
					tier: giftTier.tier.number,
					isCyr: true
				});
			});
			if (!grant) return alreadyGifted;

			await Promise.all([globalClient.fetchRUser(targetUser.id), globalClient.fetchRUser(user.id)]);

			return `Donated ${formatDuration(giftTier.duration)} of ${label} perks to ${targetUser.mention}. It lasts until <t:${Math.floor(grant.expiresAt.getTime() / 1000)}:f>.`;
		}

		return 'Invalid command.';
	}
});
