import { formatDuration, stringMatches, Time } from '@oldschoolgg/toolkit';
import { Bank, Items, resolveItems } from 'oldschooljs';

import { cachedAutocomplete } from '@/discord/autocompleteCache.js';
import { Offerables } from '@/lib/data/offerData.js';
import Prayer from '@/lib/skilling/skills/prayer.js';
import type { OfferingActivityTaskOptions } from '@/lib/types/minions.js';
import { formatTripDuration } from '@/lib/util/minionUtils.js';
import { birdEggs, offerBirdEgg, offerItem } from '@/mahoji/lib/abstracted_commands/offerCommand.js';

const specialBones = [
	{
		item: Items.getOrThrow('Long bone'),
		xp: 4500
	},
	{
		item: Items.getOrThrow('Curved bone'),
		xp: 6750
	}
];

const offerables = new Set(
	[...Offerables, ...specialBones.map(i => i.item), ...birdEggs, ...Prayer.Bones]
		.map(i => resolveItems(i.name))
		.map(i => i[0])
);

export const offerCommand = defineCommand({
	name: 'offer',
	description: 'Offer bones, bird eggs or unsireds.',
	attributes: {
		requiresMinion: true,
		requiresMinionNotBusy: true,
		examples: ['/offer name:Dragon bones']
	},
	options: [
		{
			type: 'String',
			name: 'name',
			description: 'The thing you want to offer.',
			required: true,
			autocomplete: cachedAutocomplete({
				async load({ getUser }) {
					const user = await getUser();
					return user.bank.items().filter(([item]) => offerables.has(item.id));
				},
				match(candidates, { value }) {
					return candidates
						.filter(([item]) => !value || item.name.toLowerCase().includes(value.toLowerCase()))
						.map(([item, quantity]) => ({
							name: `${item.name} (${quantity}x Owned)`,
							value: item.name.toLowerCase()
						}));
				}
			})
		},
		{
			type: 'Integer',
			name: 'quantity',
			description: 'The quantity you want to offer (optional).',
			required: false,
			min_value: 1
		}
	],
	run: async ({ options, user, channelId, interaction, rng }) => {
		const userBank = user.bank;

		await interaction.defer();
		let { quantity } = options;
		const whichOfferable = Offerables.find(
			item =>
				stringMatches(options.name, item.name) ||
				item.aliases?.some(alias => stringMatches(alias, options.name))
		);
		if (whichOfferable) {
			return offerItem(rng, user, whichOfferable, quantity);
		}

		const egg = birdEggs.find(egg => stringMatches(options.name, egg.name));
		if (egg) {
			return offerBirdEgg(rng, user, egg, quantity);
		}

		const specialBone = specialBones.find(bone => stringMatches(bone.item.name, options.name));
		if (specialBone) {
			if (user.QP < 8) {
				return 'You need at least 8 QP to offer long/curved bones for XP.';
			}
			if (user.skillsAsLevels.construction < 30) {
				return 'You need at least level 30 Construction to offer long/curved bones for XP.';
			}
			const amountHas = userBank.amount(specialBone.item.id);
			if (!quantity) quantity = Math.max(amountHas, 1);
			if (amountHas < quantity) {
				return `You don't have ${quantity}x ${specialBone.item.name}, you have ${amountHas}.`;
			}
			const xp = quantity * specialBone.xp;
			await Promise.all([
				user.addXP({
					skillName: 'construction',
					amount: xp
				}),
				user.removeItemsFromBank(new Bank().add(specialBone.item.id, quantity))
			]);
			return `You handed over ${quantity} ${specialBone.item.name}${
				quantity > 1 ? "'s" : ''
			} to Barlak and received ${xp} Construction XP.`;
		}

		const speedMod = 1.5;

		const bone = Prayer.Bones.find(
			bone => stringMatches(bone.name, options.name) || stringMatches(bone.name.split(' ')[0], options.name)
		);

		if (!bone) {
			return "That's not a valid bone to offer.";
		}

		if (user.skillsAsLevels.prayer < bone.level) {
			return `${user.minionName} needs ${bone.level} Prayer to offer ${bone.name}.`;
		}

		const timeToBuryABone = speedMod * (Time.Second * 1.2 + Time.Second / 4);

		const amountOfThisBone = userBank.amount(bone.inputId);
		if (!amountOfThisBone) return `You have no ${bone.name}.`;

		const maxTripLength = await user.calcMaxTripLength('Offering');

		// If no quantity provided, set it to the max.
		if (!quantity) {
			quantity = Math.min(Math.floor(maxTripLength / timeToBuryABone), amountOfThisBone);
		}

		// Check the user has the required bones to bury.
		if (amountOfThisBone < quantity) {
			return `You dont have ${quantity}x ${bone.name}.`;
		}

		const duration = quantity * timeToBuryABone;

		if (duration > maxTripLength) {
			return `${user.minionName} can't go on trips longer than ${formatDuration(
				maxTripLength
			)}, try a lower quantity. The highest amount of ${bone.name}s you can bury is ${Math.floor(
				maxTripLength / timeToBuryABone
			)}.`;
		}

		await user.removeItemsFromBank(new Bank().add(bone.inputId, quantity));

		await ActivityManager.startTrip<OfferingActivityTaskOptions>({
			boneID: bone.inputId,
			userID: user.id,
			channelId,
			quantity,
			duration,
			type: 'Offering'
		});
		return `${user.minionName} is now offering ${quantity}x ${
			bone.name
		} at the Chaos altar, they are expected to finish ${formatTripDuration(user, duration)}.`;
	}
});
