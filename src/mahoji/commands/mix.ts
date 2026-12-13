import { InventionID, inventionBoosts, inventionItemBoost } from '@/lib/bso/skills/invention/inventions.js';

import { formatDuration, reduceNumByPercent, stringMatches, Time } from '@oldschoolgg/toolkit';
import { Bank, EItem } from 'oldschooljs';

import Herblore from '@/lib/skilling/skills/herblore/herblore.js';
import type { HerbloreActivityTaskOptions } from '@/lib/types/minions.js';
import { formatTripDuration } from '@/lib/util/minionUtils.js';

export const mixCommand = defineCommand({
	name: 'mix',
	description: 'Mix potions to train Herblore.',
	attributes: {
		requiresMinion: true,
		requiresMinionNotBusy: true,
		examples: ['/mix name:Prayer potion']
	},
	options: [
		{
			type: 'String',
			name: 'name',
			description: 'The potion you want to mix.',
			required: true,
			autocomplete: async ({ value, options }: StringAutoComplete) => {
				const useWesley = options.wesley === 'true';
				const useZahur = options.zahur === 'true';
				const search = value?.toLowerCase() ?? '';
				return Herblore.Mixables.filter(
					item =>
						((!useWesley && !useZahur) || (useWesley && item.wesley) || (useZahur && item.zahur)) &&
						item.item.name.toLowerCase().includes(search)
				).map(({ item }) => ({ name: item.name, value: item.name }));
			}
		},
		{
			type: 'Integer',
			name: 'quantity',
			description: 'The quantity you want to mix (optional).',
			required: false,
			min_value: 1
		},
		{
			type: 'Boolean',
			name: 'wesley',
			description: 'If available, pay Wesley to crush items. (optional).',
			required: false
		},
		{
			type: 'Boolean',
			name: 'zahur',
			description:
				'If available, use Zahur to clean herbs, make unfinished potions or decant coconut milk. (optional).',
			required: false
		}
	],
	run: async ({ options, user, channelId }) => {
		const mixableItem = Herblore.Mixables.find(
			i => stringMatches(i.item.name, options.name) || i.aliases.some(alias => stringMatches(alias, options.name))
		);
		if (!mixableItem) return 'That is not a valid mixable item.';

		if (user.skillsAsLevels.herblore < mixableItem.level) {
			return `${user.minionName} needs ${mixableItem.level} Herblore to make ${mixableItem.item.name}.`;
		}

		if (mixableItem.qpRequired && user.QP < mixableItem.qpRequired) {
			return `You need at least **${mixableItem.qpRequired}** QP to make ${mixableItem.item.name}.`;
		}

		const requiredItems = new Bank(mixableItem.inputItems);
		const baseCost = new Bank(mixableItem.inputItems);
		const { zahur, wesley, quantity: optionQuantity } = options;
		const isZahurCoconutMilk = zahur && mixableItem.item.id === EItem.COCONUT_MILK;
		const {
			tickRate,
			bankTimePerPotion,
			item: { name: itemName },
			wesley: mixableWesley,
			zahur: mixableZahur
		} = mixableItem;

		const userBank = user.bankWithGP;
		const boosts: string[] = [];

		let timeToMixSingleItem = tickRate * Time.Second * 0.6 + bankTimePerPotion * Time.Second;

		let cost = 'is now';

		const isInstantTrip = (zahur && mixableZahur) || (wesley && mixableWesley);
		if (isInstantTrip) {
			timeToMixSingleItem = 0.000_001;
			if (isZahurCoconutMilk) {
				cost = 'is now having Zahur help with';
			} else {
				requiredItems.add('Coins', mixableWesley ? 50 : 200);
				cost = `decided to pay ${
					mixableWesley ? 'Wesley 50' : 'Zahur 200'
				} gp for each item so they don't have to go.`;
			}
		}

		const maxTripLength = await user.calcMaxTripLength('Herblore');
		let quantity = optionQuantity ?? mixableItem.defaultQuantity;
		const maxCanDo = user.bankWithGP.fits(baseCost);
		const maxCanMix = Math.floor(maxTripLength / timeToMixSingleItem);

		if (!user.owns(requiredItems)) {
			return `You don't have the required items for ${mixableItem.item.name}: ${requiredItems}.`;
		}

		if (!quantity) {
			quantity = maxCanMix;
			if (maxCanDo < quantity && maxCanDo !== 0) quantity = maxCanDo;
		}

		if (!(wesley && mixableWesley) && !(zahur && mixableZahur)) {
			const boostedTimeToMixSingleItem = reduceNumByPercent(
				timeToMixSingleItem,
				inventionBoosts.mechaMortar.herbloreSpeedBoostPercent
			);
			const boostResult = await inventionItemBoost({
				user,
				inventionID: InventionID.MechaMortar,
				duration: Math.min(
					maxTripLength,
					Math.min(maxCanDo, options.quantity ?? Math.floor(maxTripLength / boostedTimeToMixSingleItem)) *
						boostedTimeToMixSingleItem
				)
			});
			if (boostResult.success) {
				timeToMixSingleItem = boostedTimeToMixSingleItem;
				boosts.push(
					`${inventionBoosts.mechaMortar.herbloreSpeedBoostPercent}% boost for Mecha-Mortar (${boostResult.messages})`
				);
				if (!options.quantity) quantity = Math.min(maxCanDo, Math.floor(maxTripLength / timeToMixSingleItem));
			}
		}

		quantity = Math.max(1, quantity);

		if (quantity * timeToMixSingleItem > maxTripLength)
			return `${user.minionName} can't go on trips longer than ${formatDuration(
				maxTripLength
			)}, try a lower quantity. The highest amount of ${itemName} you can mix is ${maxCanMix}.`;

		const finalCost = requiredItems.clone().multiply(quantity);
		if (!user.owns(finalCost)) {
			return `You don't have enough items. For ${quantity}x ${itemName}, you're missing **${finalCost
				.clone()
				.remove(userBank)}**.`;
		}

		await user.transactItems({ itemsToRemove: finalCost });

		await ClientSettings.updateBankSetting('herblore_cost_bank', finalCost);

		const duration = isInstantTrip ? Time.Second * 2 : quantity * timeToMixSingleItem;

		await ActivityManager.startTrip<HerbloreActivityTaskOptions>({
			mixableID: mixableItem.item.id,
			userID: user.id,
			channelId,
			zahur: Boolean(zahur),
			wesley: Boolean(wesley),
			quantity,
			duration,
			type: 'Herblore'
		});

		let str = `${user.minionName} ${cost} making ${quantity}x ${
			mixableItem.outputMultiple ? 'batches of' : ''
		}${itemName}, it'll take around ${formatTripDuration(user, duration)} to finish.`;
		if (boosts.length > 0) {
			str += `\n**Boosts:** ${boosts.join(', ')}`;
		}

		return str;
	}
});
