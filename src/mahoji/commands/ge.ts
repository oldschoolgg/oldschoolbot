import { dateFm } from '@oldschoolgg/discord';
import { evalMathExpression, formatDuration, partialMatch, sumArr, uniqueArr } from '@oldschoolgg/toolkit';
import { Items, toKMB } from 'oldschooljs';

import type { GEListing, GETransaction } from '@/prisma/main.js';
import { cachedAutocomplete } from '@/discord/autocompleteCache.js';
import { defineOption, itemOption, tradeableItemArr } from '@/discord/index.js';
import { marketPricemap } from '@/lib/cache.js';
import { GeImageGenerator } from '@/lib/canvas/geImage.js';
import { PerkTier } from '@/lib/constants.js';
import { createGECancelButton, GrandExchange } from '@/lib/grandExchange.js';
import { createChart } from '@/lib/util/chart.js';
import itemIsTradeable from '@/lib/util/itemIsTradeable.js';
import { cancelGEListingCommand } from '@/mahoji/lib/abstracted_commands/cancelGEListingCommand.js';

export type GEListingWithTransactions = GEListing & {
	buyTransactions: GETransaction[];
	sellTransactions: GETransaction[];
};

function parseNumber(str: string) {
	if (typeof str === 'number') str = `${str}`;
	const number = evalMathExpression(str);
	if (!number) return -1;
	return number;
}

function geListingToString(
	listing: GEListingWithTransactions,
	buyLimit?: Awaited<ReturnType<(typeof GrandExchange)['checkBuyLimitForListing']>>
) {
	const item = Items.getOrThrow(listing.item_id);
	const allTransactions = [...listing.buyTransactions, ...listing.sellTransactions];
	const verb = listing.type === 'Buy' ? 'Buying' : 'Selling';
	const pastVerb = listing.type === 'Buy' ? 'bought' : 'sold';
	const action = listing.type.toLowerCase();
	const itemQty = `${toKMB(listing.total_quantity)} ${item.name}`;

	const totalSold = listing.total_quantity - listing.quantity_remaining;
	const totalPricePaidSoFar = toKMB(
		sumArr(allTransactions.map(i => i.quantity_bought * Number(i.price_per_item_after_tax)))
	);
	const totalTaxPaidSoFar = toKMB(sumArr(allTransactions.map(i => Number(i.total_tax_paid))));

	if (listing.cancelled_at) {
		return `Cancelled offer to ${action} ${itemQty}. ${totalSold} ${pastVerb}.`;
	}

	if (listing.fulfilled_at) {
		return `Completed offer to ${action} ${itemQty}. ${totalSold} ${pastVerb} for a total amount of ${totalPricePaidSoFar} (${totalTaxPaidSoFar} tax paid).`;
	}

	const buyLimitStr =
		buyLimit !== undefined && buyLimit.remainingItemsCanBuy !== buyLimit.buyLimit
			? ` (${buyLimit.remainingItemsCanBuy.toLocaleString()}/${buyLimit.buyLimit.toLocaleString()} remaining in buy limit currently)`
			: '';

	return `${verb} ${itemQty}, ${toKMB(
		listing.quantity_remaining
	)} are remaining to ${listing.type.toLowerCase()}, asking for ${toKMB(
		Number(listing.asking_price_per_item)
	)} GP each. ${allTransactions.length}x transactions made.${buyLimitStr}`;
}

const quantityOption = defineOption({
	name: 'quantity',
	description: 'The quantity of the item to exchange (e.g. 7, 5k, 10m).',
	type: 'String',
	required: true
});

const priceOption = defineOption({
	name: 'price',
	description: 'The price to exchange each item at. (e.g. 7, 5k, 10m).',
	type: 'String',
	required: true
});

export const geCommand = defineCommand({
	name: 'ge',
	description: 'Exchange grandly with other players on the bot!',
	options: [
		{
			type: 'Subcommand',
			name: 'buy',
			description: 'Purchase something from the grand exchange.',
			options: [
				{
					type: 'String',
					name: 'item',
					description: 'The item you want to pick.',
					required: true,
					autocomplete: async ({ value, userId }: StringAutoComplete) => {
						if (!value) {
							const tradesOfUser = (
								await prisma.gEListing.findMany({
									where: {
										user_id: userId,
										type: 'Buy'
									},
									select: {
										item_id: true
									},
									orderBy: { created_at: 'desc' },
									take: 10
								})
							).map(i => i.item_id);
							return uniqueArr(tradesOfUser).map(itemID => ({
								name: Items.itemNameFromId(itemID)!,
								value: itemID.toString()
							}));
						}
						const res = tradeableItemArr.filter(i => partialMatch(value, i.key));
						return res.map(i => ({ name: `${i.name}`, value: i.id.toString() }));
					}
				},
				quantityOption,
				priceOption
			]
		},
		{
			type: 'Subcommand',
			name: 'sell',
			description: 'Sell something on the grand exchange.',
			options: [
				{
					name: 'item',
					type: 'String',
					description: 'The item you want to sell.',
					required: true,
					autocomplete: cachedAutocomplete({
						async load({ getUser }) {
							const user = await getUser();
							return user.bank.items().filter(([item]) => item.tradeable_on_ge);
						},
						match(items, { value, options }) {
							const requestedQuantity = Math.max(0, parseNumber(options.quantity ?? ''));
							return items
								.filter(([, quantity]) => requestedQuantity <= quantity)
								.filter(([item]) => !value || partialMatch(value, item))
								.map(([item, quantity]) => ({
									name: `${item.name} (${quantity}x Owned)`,
									value: item.name
								}));
						}
					})
				},
				quantityOption,
				priceOption
			]
		},
		{
			type: 'Subcommand',
			name: 'my_listings',
			description: 'View your listings',
			options: [
				{
					type: 'Integer',
					name: 'page',
					description: 'The page you want to view.',
					required: false,
					min_value: 1,
					max_value: 10
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'cancel',
			description: 'Cancel one of your listings.',
			options: [
				{
					type: 'String',
					name: 'listing',
					description: 'The listing to cancel.',
					required: true,
					autocomplete: async ({ userId }: StringAutoComplete) => {
						const listings = await prisma.gEListing.findMany({ where: { user_id: userId } });
						return listings
							.filter(i => !i.cancelled_at && !i.fulfilled_at && i.quantity_remaining > 0)
							.map(l => ({
								name: `${l.type} ${l.total_quantity}x ${Items.itemNameFromId(l.item_id)!}`,
								value: l.userfacing_id
							}));
					}
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'stats',
			description: 'View your g.e stats',
			options: []
		},
		{
			type: 'Subcommand',
			name: 'price',
			description: 'Lookup the market price of an item on the g.e',
			options: [
				{
					type: 'String',
					name: 'item',
					description: 'The item to lookup.',
					required: true,
					autocomplete: async ({ value }: StringAutoComplete) => {
						const listings = Array.from(marketPricemap.values());
						return listings
							.filter(i =>
								!value
									? true
									: Items.itemNameFromId(i.itemID)?.toLowerCase().includes(value.toLowerCase())
							)
							.map(l => ({
								name: `${Items.itemNameFromId(l.itemID)!}`,
								value: l.itemID.toString()
							}));
					}
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'view',
			description: 'Lookup information about an item on the g.e',
			options: [
				{
					...itemOption(item => Boolean(item.tradeable_on_ge)),
					name: 'item',
					description: 'The item to view.'
				}
			]
		}
	],
	run: async ({ options, user, interaction }) => {
		await interaction.defer();

		if (options.price) {
			const data = marketPricemap.get(Number(options.price.item));
			if (!data) {
				return "We don't have price data for that item.";
			}
			return `The current market price of ${Items.itemNameFromId(data.itemID)!} is ${toKMB(
				data.guidePrice
			)} (${data.guidePrice.toLocaleString()}) GP.

**Recent price:** ${toKMB(data.averagePriceLast100)} (${data.averagePriceLast100.toLocaleString()}) GP.

This price is a guide only, calculated from average sale prices, it may not be accurate, it may change, or not reflect the true market price.`;
		}

		if (options.stats) {
			const totalGPYourSales = await prisma.gETransaction.aggregate({
				where: {
					sell_listing: {
						user_id: user.id
					}
				},
				_sum: {
					total_tax_paid: true
				}
			});
			const totalGPYourTransactions = await prisma.gETransaction.aggregate({
				where: {
					OR: [
						{
							sell_listing: {
								user_id: user.id
							}
						},
						{
							buy_listing: {
								user_id: user.id
							}
						}
					]
				},
				_sum: {
					total_tax_paid: true
				}
			});

			const { slots } = await GrandExchange.calculateSlotsOfUser(user);

			return `
The next buy limit reset is at: ${dateFm(GrandExchange.getInterval().end)}, it resets every ${formatDuration(
				GrandExchange.config.buyLimit.interval
			)}.


**G.E Slots You Can Use:** ${slots}
**Taxes you have paid:** ${(totalGPYourSales._sum.total_tax_paid ?? 0).toLocaleString()} GP
**Total Tax Paid on your sales AND purchases:** ${(totalGPYourTransactions._sum.total_tax_paid ?? 0).toLocaleString()} GP`;
		}

		if (options.my_listings) {
			const activeListings = await prisma.gEListing.findMany({
				where: {
					user_id: user.id,
					quantity_remaining: {
						gt: 0
					},
					fulfilled_at: null,
					cancelled_at: null
				},
				include: {
					buyTransactions: true,
					sellTransactions: true
				},
				orderBy: {
					created_at: 'desc'
				}
			});
			const recentInactiveListings = await prisma.gEListing.findMany({
				where: {
					user_id: user.id,
					OR: [
						{
							fulfilled_at: {
								not: null
							}
						},
						{
							cancelled_at: {
								not: null
							}
						},
						{
							quantity_remaining: 0
						}
					]
				},
				include: {
					buyTransactions: true,
					sellTransactions: true
				},
				orderBy: {
					created_at: 'desc'
				},
				take: 5
			});

			const slots = await GrandExchange.calculateSlotsOfUser(user);
			const image = await GeImageGenerator.createInterface({
				maxSlots: slots.maxPossible,
				slotsUsed: slots.slots,
				page: options.my_listings.page ?? 1,
				activeListings
			});

			const geResult = {
				content: `**Active Listings**\n${(
					await Promise.all(
						activeListings.map(async listing => {
							const buyLimit = await GrandExchange.checkBuyLimitForListing(listing);
							return geListingToString(listing, buyLimit);
						})
					)
				).join('\n')}\n\n**Recent Fulfilled/Cancelled Listings**\n${recentInactiveListings
					.map(i => geListingToString(i))
					.join('\n')}`,
				files: [
					{
						name: 'ge.png',
						buffer: image!
					}
				]
			};

			return geResult;
		}

		if (options.view) {
			if (options.view.item) {
				const item = Items.getItem(options.view.item);
				if (!item) return 'Invalid item.';
				if (!itemIsTradeable(item.id)) return 'That item is not tradeable on the Grand Exchange.';
				const priceData = marketPricemap.get(item.id);
				let baseMessage = `**${item.name}**
**Buy Limit Per 4 hours:** ${GrandExchange.getItemBuyLimit(item).toLocaleString()}`;
				if (priceData) {
					baseMessage += `
**Market Price:** ${toKMB(priceData.guidePrice)} (${priceData.guidePrice.toLocaleString()}) GP.
**Recent Price:** ${toKMB(priceData.averagePriceLast100)} (${priceData.averagePriceLast100.toLocaleString()}) GP.

`;
				}
				if ((await user.fetchPerkTier()) < PerkTier.Four) {
					return baseMessage;
				}
				let result = await prisma.$queryRawUnsafe<
					{ total_quantity_bought: number; average_price_per_item_before_tax: number; week: Date }[]
				>(`SELECT
  DATE_TRUNC('week', sellTransactions.created_at) AS week,
  AVG(sellTransactions.price_per_item_before_tax) AS average_price_per_item_before_tax,
  SUM(sellTransactions.quantity_bought)::int AS total_quantity_bought
FROM
  ge_listing
INNER JOIN
  ge_transaction AS sellTransactions ON ge_listing.id = sellTransactions.sell_listing_id
WHERE
  ge_listing.item_id = ${item.id}
AND
  ge_listing.cancelled_at IS NULL
AND
  ge_listing.fulfilled_at IS NOT NULL
GROUP BY
  week
ORDER BY
  week ASC;
`);
				if (result.length < 1) return baseMessage;
				if (result[0].average_price_per_item_before_tax <= 1_000_000) {
					result = result.filter(i => i.total_quantity_bought > 1);
				}
				const buffer = await createChart({
					title: `Price History for ${item.name}`,
					format: 'kmb',
					values: result.map(i => [new Date(i.week).toDateString(), i.average_price_per_item_before_tax]),
					type: 'line'
				});

				return {
					content: baseMessage,
					files: [{ name: 'chart.png', buffer }]
				};
			}
		}

		if (GrandExchange.locked) {
			return 'The Grand Exchange is currently locked, please try again later.';
		}

		if (options.buy || options.sell) {
			const result = await GrandExchange.preCreateListing({
				user,
				itemName: (options.buy?.item ?? options.sell?.item)!,
				price: parseNumber((options.buy?.price ?? options.sell?.price)!),
				quantity: parseNumber((options.buy?.quantity ?? options.sell?.quantity)!),
				type: options.buy ? 'Buy' : 'Sell'
			});

			if ('error' in result) return result.error;

			await interaction.confirmation(result.confirmationStr);
		}

		if (options.cancel) {
			return cancelGEListingCommand(user, options.cancel.listing);
		}

		if (options.buy) {
			const result = await GrandExchange.createListing({
				user,
				itemName: options.buy?.item,
				price: parseNumber(options.buy?.price),
				quantity: parseNumber(options.buy?.quantity),
				type: 'Buy'
			});

			if (typeof result.error === 'string') return result.error;
			const { createdListing } = result;

			return {
				content: `Successfully created a listing to buy ${toKMB(
					createdListing.total_quantity
				)} ${Items.itemNameFromId(createdListing.item_id)} for ${toKMB(
					Number(createdListing.asking_price_per_item)
				)} GP each.`,
				components: [createGECancelButton(createdListing)]
			};
		}

		if (options.sell) {
			const result = await GrandExchange.createListing({
				user,
				itemName: options.sell.item,
				price: parseNumber(options.sell.price),
				quantity: parseNumber(options.sell.quantity),
				type: 'Sell'
			});

			if (typeof result.error === 'string') return result.error;
			const { createdListing } = result;

			return {
				content: `Successfully created a listing to sell ${toKMB(
					createdListing.total_quantity
				)} ${Items.itemNameFromId(createdListing.item_id)} for ${toKMB(
					Number(createdListing.asking_price_per_item)
				)} GP each.`,
				components: [createGECancelButton(createdListing)]
			};
		}

		return 'Invalid command.';
	}
});
