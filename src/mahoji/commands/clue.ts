import { checkElderClueRequirements } from '@/lib/bso/elderClueRequirements.js';

import { formatDuration, increaseNumByPercent, isWeekend, notEmpty, stringMatches, Time } from '@oldschoolgg/toolkit';
import { Bank, type Item, type ItemBank, Items } from 'oldschooljs';
import { clamp } from 'remeda';

import { MessageBuilderClass } from '@/discord/MessageBuilder.js';
import { type ClueTier, ClueTiers } from '@/lib/clues/clueTiers.js';
import { clueHunterOutfit } from '@/lib/data/CollectionsExport.js';
import { cachedAutocomplete } from '@/discord/autocompleteCache.js';
import { getPOHObject } from '@/lib/poh/index.js';
import type { ClueActivityTaskOptions } from '@/lib/types/minions.js';
import { formatTripDuration } from '@/lib/util/minionUtils.js';
import { getPOH } from '@/mahoji/lib/abstracted_commands/pohCommand.js';

export async function calcClueScores(user: MUser) {
	const { actualCluesBank } = await user.calcActualClues();
	const stats = await user.fetchStats();
	const openableBank = new Bank(stats.openable_scores as ItemBank);
	return openableBank
		.items()
		.map(entry => {
			const tier = ClueTiers.find(i => i.id === entry[0].id);
			if (!tier) return null;
			return {
				tier,
				casket: Items.getOrThrow(tier.id),
				clueScroll: Items.getOrThrow(tier.scrollID),
				opened: openableBank.amount(tier.id),
				actualOpened: actualCluesBank.amount(tier.scrollID)
			};
		})
		.filter(notEmpty);
}

function reducedClueTime(clueTier: ClueTier, score: number) {
	// Every 3 hours become 1% better to a cap of 10%
	const percentReduced = Math.min(Math.floor(score / ((Time.Hour * 3) / clueTier.timeToFinish)), 10);
	const amountReduced = (clueTier.timeToFinish * percentReduced) / 100;
	const reducedTime = clueTier.timeToFinish - amountReduced;

	return [reducedTime, percentReduced];
}

function shouldApplyBoost(clueTier: ClueTier, item: string, hasAchievementDiaryCape: boolean) {
	switch (clueTier.name) {
		case 'Elite':
			return (item !== 'Kandarin headgear 4' && item !== 'Fremennik sea boots 4') || !hasAchievementDiaryCape;
		case 'Master':
			return item !== 'Kandarin headgear 4' || !hasAchievementDiaryCape;
		case 'Hard':
			return item !== 'Wilderness sword 3' || !hasAchievementDiaryCape;
		default:
			return true;
	}
}

interface ClueBoost {
	item: Item;
	boost: string;
	durationMultiplier: number;
}

function applyClueBoosts(user: MUser, boostList: ClueBoost[], boosts: string[], duration: number, clueTier: ClueTier) {
	let hasAchievementDiaryCape = false;
	for (const boost of boostList) {
		if (user.hasEquippedOrInBank(boost.item.name)) {
			if (shouldApplyBoost(clueTier, boost.item.name, hasAchievementDiaryCape)) {
				boosts.push(boost.boost);
				duration *= boost.durationMultiplier;
			}
			if (boost.item.name === 'Achievement diary cape') {
				hasAchievementDiaryCape = true;
			}
		}
	}
	return { duration, boosts };
}

export const clueCommand = defineCommand({
	name: 'clue',
	description: 'Send your minion to complete clue scrolls.',
	attributes: {
		requiresMinion: true,
		examples: ['/clue tier:easy']
	},
	options: [
		{
			type: 'String',
			name: 'tier',
			description: 'The clue you want to do.',
			required: true,
			autocomplete: cachedAutocomplete({
				async load({ getUser }) {
					const user = await getUser();
					return ClueTiers.map(i => ({
						name: `${i.name} (${user.bank.amount(i.scrollID)}x Owned)`,
						value: i.name
					}));
				},
				match(candidates, { value }) {
					return candidates.filter(i => !value || i.value.toLowerCase().includes(value.toLowerCase()));
				}
			})
		},
		{
			type: 'Integer',
			name: 'quantity',
			description: 'The quantity you want to do.',
			required: false,
			min_value: 1
		},
		{
			type: 'String',
			name: 'implings',
			description: 'Implings to use for multiple clues per trip.',
			required: false,
			autocomplete: cachedAutocomplete({
				async load({ getUser }) {
					const user = await getUser();
					return ClueTiers.filter(t => t.name !== 'Beginner')
						.flatMap(t => t.implings ?? [])
						.map(id => Items.get(id))
						.filter(notEmpty)
						.filter(imp => user.bank.has(imp.id))
						.map(imp => ({ id: imp.id, name: imp.name, quantity: user.bank.amount(imp.id) }));
				},
				match(candidates, { value, options }) {
					const tier = ClueTiers.find(
						t => stringMatches(t.name, options.tier ?? '') || t.id.toString() === options.tier
					);
					return candidates
						.filter(i => !tier || tier.implings?.includes(i.id))
						.filter(i => !value || i.name.toLowerCase().includes(value.toLowerCase()))
						.map(i => ({ name: `${i.name} (${i.quantity}x Owned)`, value: i.name }));
				}
			})
		}
	],
	run: async ({ options, user, channelId, rng }) => {
		if (options.tier === 'Elder (Info)') {
			const reqs = await checkElderClueRequirements(user);
			if (reqs.unmetRequirements.length > 0) {
				return `You do not have the requirements to do Elder clues.

${reqs.unmetRequirements.map(str => `- ${str}`).join('\n')}`;
			}
			return 'You meet all the requirements to do Elder clues.';
		}

		if (await user.minionIsBusy()) {
			return 'Your minion is busy.';
		}

		const clueTier = ClueTiers.find(
			tier => stringMatches(tier.id.toString(), options.tier) || stringMatches(tier.name, options.tier)
		);
		if (!clueTier) return 'Invalid clue tier.';

		if (clueTier.name === 'Grandmaster' && !user.cl.has('Reward casket (grandmaster)')) {
			const clueScores = await calcClueScores(user);
			for (const { tier, actualOpened } of clueScores) {
				if (actualOpened < tier.qtyForGrandmasters) {
					return `You're too inexperienced to complete Grandmaster clues, you need to complete ${tier.qtyForGrandmasters} ${tier.name} clues first.`;
				}
			}

			if (user.QP < 250) return 'You need atleast 250 QP to do Grandmaster clues.';

			for (const [key, value] of Object.entries(user.skillsAsLevels)) {
				if (value < 90) {
					return `You need atleast level 90 in all skills to do Grandmaster clues, you have level ${value} ${key}.`;
				}
			}
		}
		if (clueTier.name === 'Elder') {
			const result = await checkElderClueRequirements(user);
			if (result.unmetRequirements.length > 0) {
				return `You don't have the requirements to do Elder clues: ${result.unmetRequirements.join(', ')}`;
			}
		}

		let maxTripLength = await user.calcMaxTripLength('ClueCompletion');

		const boosts = [];

		if (user.hasEquippedOrInBank('Clue bag')) {
			const boostPercent = 20;
			maxTripLength = increaseNumByPercent(maxTripLength, boostPercent);
			boosts.push(`${boostPercent}% longer trip length for Clue bag`);
		}

		const stats = await user.fetchStats();

		let [timeToFinish, percentReduced] = reducedClueTime(
			clueTier,
			(stats.openable_scores as ItemBank)[clueTier.id] ?? 1
		);

		if (percentReduced >= 1) boosts.push(`${percentReduced}% for Clue score`);
		const poh = await getPOH(user.id);
		const hasOrnateJewelleryBox = poh.jewellery_box === getPOHObject('Ornate jewellery box').id;
		const hasJewelleryBox = poh.jewellery_box !== null;
		const hasXericTalisman = poh.amulet === getPOHObject("Mounted xeric's talisman").id;

		// Global Boosts
		const globalBoosts = [
			{
				condition: () => true,
				boost: '👻 2x Boost',
				durationMultiplier: 0.5
			},
			{
				condition: () => user.hasEquippedOrInBank(clueHunterOutfit, 'every'),
				boost: '2x Boost for Clue hunter outfit',
				durationMultiplier: 0.5
			},
			{
				condition: isWeekend,
				boost: '10% for Weekend',
				durationMultiplier: 0.9
			},
			{
				condition: () => user.hasEquippedOrInBank('Max cape'),
				boost: '10% for Max cape',
				durationMultiplier: 0.9
			},
			{
				condition: () => !user.hasEquippedOrInBank('Max cape') && user.hasEquippedOrInBank('Construct. cape'),
				boost: '6% for Construction cape',
				durationMultiplier: 0.94
			},
			{
				condition: () => hasOrnateJewelleryBox,
				boost: '10% for Ornate jewellery box',
				durationMultiplier: 0.9
			},
			{
				condition: () => !hasOrnateJewelleryBox && hasJewelleryBox,
				boost: '5% for Basic/Fancy jewellery box',
				durationMultiplier: 0.95
			}
		];

		for (const { condition, boost, durationMultiplier } of globalBoosts) {
			if (condition()) {
				boosts.push(boost);
				timeToFinish *= durationMultiplier;
			}
		}

		// Xeric's Talisman boost
		if (clueTier.name === 'Medium' && hasXericTalisman) {
			boosts.push("2% for Mounted Xeric's Talisman");
			timeToFinish *= 0.98;
		}

		// Specific boosts
		const clueTierBoosts: Record<ClueTier['name'], ClueBoost[]> = {
			Beginner: [
				{
					item: Items.getOrThrow('Ring of the elements'),
					boost: '10% for Ring of the elements',
					durationMultiplier: 0.9
				}
			],
			Easy: [
				{
					item: Items.getOrThrow('Achievement diary cape'),
					boost: '10% for Achievement diary cape',
					durationMultiplier: 0.9
				},
				{
					item: Items.getOrThrow('Ring of the elements'),
					boost: '6% for Ring of the elements',
					durationMultiplier: 0.94
				}
			],
			Medium: [
				{
					item: Items.getOrThrow('Ring of the elements'),
					boost: '8% for Ring of the elements',
					durationMultiplier: 0.92
				}
			],
			Hard: [
				{
					item: Items.getOrThrow('Book of the dead'),
					boost: '5% for Book of the dead',
					durationMultiplier: 0.95
				},
				{
					item: Items.getOrThrow('Achievement diary cape'),
					boost: '10% for Achievement diary cape',
					durationMultiplier: 0.9
				},
				{
					item: Items.getOrThrow('Wilderness sword 3'),
					boost: '8% for Wilderness sword 3',
					durationMultiplier: 0.92
				},
				{
					item: Items.getOrThrow('Royal seed pod'),
					boost: '6% for Royal seed pod',
					durationMultiplier: 0.94
				},
				{
					item: Items.getOrThrow('Eternal teleport crystal'),
					boost: '4% for Eternal teleport crystal',
					durationMultiplier: 0.96
				},
				{
					item: Items.getOrThrow("Pharaoh's sceptre"),
					boost: "4% for Pharaoh's sceptre",
					durationMultiplier: 0.96
				},
				{
					item: Items.getOrThrow('Toxic blowpipe'),
					boost: '4% for Toxic blowpipe',
					durationMultiplier: 0.96
				}
			],
			Elite: [
				{
					item: Items.getOrThrow('Book of the dead'),
					boost: '5% for Book of the dead',
					durationMultiplier: 0.95
				},
				{
					item: Items.getOrThrow('Achievement diary cape'),
					boost: '10% for Achievement diary cape',
					durationMultiplier: 0.9
				},
				{
					item: Items.getOrThrow('Kandarin headgear 4'),
					boost: '7% for Kandarin headgear 4',
					durationMultiplier: 0.93
				},
				{
					item: Items.getOrThrow('Fremennik sea boots 4'),
					boost: '3% for Fremennik sea boots 4',
					durationMultiplier: 0.97
				},
				{
					item: Items.getOrThrow("Pharaoh's sceptre"),
					boost: "4% for Pharaoh's sceptre",
					durationMultiplier: 0.96
				},
				{
					item: Items.getOrThrow('Toxic blowpipe'),
					boost: '4% for Toxic blowpipe',
					durationMultiplier: 0.96
				}
			],
			Master: [
				{
					item: Items.getOrThrow('Achievement diary cape'),
					boost: '10% for Achievement diary cape',
					durationMultiplier: 0.9
				},
				{
					item: Items.getOrThrow('Kandarin headgear 4'),
					boost: '6% for Kandarin headgear 4',
					durationMultiplier: 0.94
				},
				{
					item: Items.getOrThrow('Music cape'),
					boost: '5% for Music cape',
					durationMultiplier: 0.95
				},
				{
					item: Items.getOrThrow('Eternal teleport crystal'),
					boost: '3% for Eternal teleport crystal',
					durationMultiplier: 0.97
				},
				{
					item: Items.getOrThrow('Toxic blowpipe'),
					boost: '2% for Toxic blowpipe',
					durationMultiplier: 0.98
				},
				{
					item: Items.getOrThrow('Dragon claws'),
					boost: '1% for Dragon claws',
					durationMultiplier: 0.99
				}
			],
			Grandmaster: [
				{
					item: Items.getOrThrow('Achievement diary cape'),
					boost: '10% for Achievement diary cape',
					durationMultiplier: 0.9
				}
			],
			Elder: []
		};

		const clueTierName = clueTier.name;
		const boostList = clueTierBoosts[clueTierName];
		const result = applyClueBoosts(user, boostList, boosts, timeToFinish, clueTier);

		timeToFinish = result.duration;

		const firmament = user.whichEquipped('Buried firmament');
		if (firmament) {
			timeToFinish *= 0.666;
			boosts.push(`2/3rds faster clue speed for ${firmament.name}`);
		}

		let { quantity } = options;
		const maxPerTrip = Math.floor(maxTripLength / timeToFinish);

		if (!quantity) {
			quantity = maxPerTrip;
		}
		quantity = clamp(quantity, { min: 1, max: user.bank.amount(clueTier.scrollID) });

		if (quantity === 0) {
			return `You don't have any ${clueTier.name} clue scrolls.`;
		}

		let duration = timeToFinish * quantity;

		if (duration > maxTripLength) {
			return `${user.minionName} can't go on Clue trips longer than ${formatDuration(
				maxTripLength
			)}, try a lower quantity. The highest amount you can do for ${clueTier.name} is ${Math.floor(
				maxTripLength / timeToFinish
			)}.`;
		}

		const { bank } = user;
		const numOfScrolls = bank.amount(clueTier.scrollID);

		if (!numOfScrolls || numOfScrolls < quantity) {
			return `You don't have ${quantity} ${clueTier.name} clue scrolls.`;
		}

		await user.removeItemsFromBank(new Bank().add(clueTier.scrollID, quantity));

		const randomAddedDuration = rng.randInt(
			clueTierName === 'Grandmaster' ? -5 : 1,
			clueTierName === 'Grandmaster' ? 5 : 20
		);
		duration += (randomAddedDuration * duration) / 100;

		await ActivityManager.startTrip<ClueActivityTaskOptions>({
			ci: clueTier.id,
			userID: user.id,
			channelId,
			q: quantity,
			iQty: options.quantity,
			duration,
			type: 'ClueCompletion'
		});

		const response = new MessageBuilderClass();
		const implingLootString = '';
		response.setContent(
			`${user.minionName} is now completing ${quantity}x ${
				clueTier.name
			} clues, it'll take around ${formatTripDuration(user, duration)} to finish (${((quantity / duration) * 3600000).toFixed(1)}/hr).${
				boosts.length > 0 ? `\n\n**Boosts:** ${boosts.join(', ')}.` : ''
			}${implingLootString}`
		);
		return response;
	}
});
