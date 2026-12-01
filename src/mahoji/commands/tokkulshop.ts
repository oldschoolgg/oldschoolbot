import { formatDuration, stringMatches, Time } from '@oldschoolgg/toolkit';
import { Bank, Monsters } from 'oldschooljs';

import { activity_type_enum } from '@/prisma/main/enums.js';
import { cachedAutocomplete } from '@/discord/autocompleteCache.js';
import { defineOption } from '@/discord/index.js';
import { TokkulShopItems } from '@/lib/data/buyables/tokkulBuyables.js';
import type { TokkulShopOptions } from '@/lib/types/minions.js';
import { formatTripDuration } from '@/lib/util/minionUtils.js';

const { TzTokJad } = Monsters;

const TIME_PER_50 = Time.Second;
const TIME_PER_1 = TIME_PER_50 / 50;

const tokkulShopItemOption = (action: 'buy' | 'sell') =>
	defineOption({
		name: 'name',
		description: action === 'buy' ? 'The item you want to purchase.' : 'The item you want to sell.',
		type: 'String',
		required: true,
		autocomplete: cachedAutocomplete({
			load({ getUser }) {
				return getUser();
			},
			match(user, { value, options }) {
				const quantity = Number(options.quantity) || 1;
				const query = value.toLowerCase();
				const hasDiary = user.hasDiary('karamja.easy');
				return TokkulShopItems.filter(item => {
					if (!item.name.toLowerCase().includes(query)) return false;
					if (action === 'sell') {
						return (
							Boolean(item.tokkulReturn && item.diaryTokkulReturn) &&
							user.bank.amount(item.itemID) >= quantity
						);
					}
					const cost = hasDiary ? item.diaryTokkulCost : item.tokkulCost;
					if (!item.stock || !item.tokkulCost || !item.diaryTokkulCost || !cost) return false;
					return user.bank.amount('Tokkul') >= cost * quantity;
				}).map(item => ({ name: item.name, value: item.name }));
			}
		})
	});

export const tksCommand = defineCommand({
	name: 'tokkulshop',
	description: 'Buy or sell items from the Tzhaar shops.',
	attributes: {
		requiresMinion: true,
		categoryFlags: ['minion'],
		examples: [
			'/tokkulshop buy quantity:1 name:Obsidian platebody',
			'/tokkulshop sell quantity:5000 name:Chaos rune'
		]
	},
	options: [
		{
			type: 'Subcommand',
			name: 'buy',
			description: 'Buy an item in exchange for tokkul',
			options: [
				{
					name: 'quantity',
					description: 'The quantity you want to purchase.',
					type: 'Integer',
					required: true,
					min_value: 1
				},
				tokkulShopItemOption('buy')
			]
		},
		{
			type: 'Subcommand',
			name: 'sell',
			description: 'Sell an item in exchange for tokkul',
			options: [
				{
					name: 'quantity',
					description: 'The quantity you want to sell.',
					type: 'Integer',
					required: true,
					min_value: 1
				},
				tokkulShopItemOption('sell')
			]
		}
	],
	run: async ({ channelId, options, interaction, user }) => {
		if (await user.minionIsBusy()) return `${user.minionName} is currently busy and cannot go to the Tzhaar shops.`;

		const hasKaramjaDiary = user.hasDiary('karamja.easy');
		const item = TokkulShopItems.find(i => stringMatches(i.name, options.buy?.name ?? options.sell?.name ?? ''));
		const hasKilledJad: boolean = (await user.getKC(TzTokJad.id)) >= 1;
		const isIronman = !!user.user.minion_ironman;

		if (!item) return "That's not a valid item.";

		if (item.requireFireCape && !hasKilledJad) {
			return `You are not worthy JalYt. Before you can buy/sell ${item.name}, you need to have defeated the mighty TzTok-Jad!`;
		}

		// User bank, maxTripLength, quantity given
		const { bank } = user;
		const maxTripLength = await user.calcMaxTripLength(activity_type_enum.TokkulShop);
		const quantity = options.buy?.quantity ?? options.sell?.quantity ?? 1;
		const cost = new Bank();
		const loot = new Bank();

		// Calculate the shop stock for the item the user wants to buy
		let shopStock = null;
		if (options.buy) {
			if (hasKilledJad) {
				if (isIronman) {
					shopStock = item.rinIMShopStock ?? item.rinShopStock ?? item.stock ?? null;
				} else {
					shopStock = item.rinShopStock ?? item.stock ?? null;
				}
			} else {
				shopStock = item.stock ?? null;
			}
		}

		// Calculate the amount of trips needed to buy the quantity given
		const amountOfRestocksNeededToBuy = shopStock ? Math.ceil(quantity / shopStock) : null;

		// Calculate trip duration
		const duration = amountOfRestocksNeededToBuy
			? amountOfRestocksNeededToBuy * Time.Minute
			: quantity * TIME_PER_1;

		// Calculate tokkul cost for buying or selling
		if (options.buy) {
			if (!item.diaryTokkulCost || !item.tokkulCost) return "You can't buy this item.";
			const tokkulCost = (hasKaramjaDiary ? item.diaryTokkulCost : item.tokkulCost) * quantity;
			if (!item.stock) return "This item isn't stocked.";
			cost.add('Tokkul', tokkulCost);
			loot.add(item.itemID, quantity);
		} else {
			if (!item.diaryTokkulReturn || !item.tokkulReturn) return "You can't sell this item.";
			const tokkulReturn = (hasKaramjaDiary ? item.diaryTokkulReturn : item.tokkulReturn) * quantity;
			loot.add('Tokkul', tokkulReturn);
			cost.add(item.itemID, quantity);
		}

		// If the user doesn't have the items or tokkul
		if (!bank.has(cost)) return `You don't own ${cost}.`;
		const action = options.buy ? 'buy' : 'sell';

		// Calculate the max amount of items the user can buy or sell
		const maxCanTransact = shopStock ? (maxTripLength / Time.Minute) * shopStock : (maxTripLength / 1000) * 50;

		// If the duration of the trip is longer than the users max allowed trip, give the reason why and the max they can buy or sell
		if (duration > maxTripLength) {
			return `This trip is too long. You need to ${action} less at a time, to fit your max trip length of ${formatDuration(
				maxTripLength
			)}. ${
				maxCanTransact
					? `The max ${item.name.toLowerCase()}s you can ${
							action === 'buy' ? 'buy' : 'sell'
						} is ${maxCanTransact}`
					: ''
			}`;
		}

		// Confirmation the user has to accept before trip is sent
		await interaction.confirmation(
			`Are you sure you want to spend ${cost} to get ${loot}? The trip to ${action} them will take ${formatDuration(
				duration
			)}.`
		);

		// Remove the cost, and update bank settings
		await user.transactItems({ itemsToRemove: cost });
		await ClientSettings.updateBankSetting('tks_cost', cost);

		// Tokkul shop activity
		await ActivityManager.startTrip<TokkulShopOptions>({
			userID: user.id,
			channelId,
			quantity: loot.items()[0][1],
			type: 'TokkulShop',
			duration,
			itemID: loot.items()[0][0].id
		});

		// Trip start message
		return `${user.minionName} is now ${action}ing ${action === 'buy' ? loot : cost} ${
			action === 'buy' ? 'from' : 'to'
		} the Tzhaar Shops, in return for ${action === 'buy' ? cost : loot}. The trip will return ${formatTripDuration(user, duration)}.`;
	}
});
