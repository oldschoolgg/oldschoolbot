import { isSuperUntradeable } from '@/lib/bso/bsoUtil.js';

import { ButtonBuilder, ButtonStyle, EmbedBuilder, messageLink, time } from '@oldschoolgg/discord';
import { Emoji, parseDuration, Time } from '@oldschoolgg/toolkit';
import { Bank, type ItemBank, toKMB } from 'oldschooljs';
import { chunk } from 'remeda';

import type { Giveaway } from '@/prisma/main.js';
import { cachedAutocomplete } from '@/discord/autocompleteCache.js';
import { giveawayCache } from '@/lib/cache.js';
import { BitField, patronFeatures } from '@/lib/constants.js';
import { EmojiId } from '@/lib/data/emojis.js';
import { baseFilters, filterableTypes } from '@/lib/data/filterables.js';
import { marketPriceOfBank } from '@/lib/marketPrices.js';
import { generateGiveawayContent } from '@/lib/util/giveaway.js';
import itemIsTradeable from '@/lib/util/itemIsTradeable.js';
import { makeBankImage } from '@/lib/util/makeBankImage.js';
import { parseBank } from '@/lib/util/parseStringBank.js';

function userHasUnlimitedGiveaways(user: MUser) {
	return user.isTrusted || user.bitfield.includes(BitField.UnlimitedGiveaways);
}

export function makeGiveawayButtons(giveawayID: string) {
	return [
		new ButtonBuilder()
			.setCustomId(`GW_JOIN_${giveawayID}`)
			.setLabel('Join Giveaway')
			.setStyle(ButtonStyle.Primary),
		new ButtonBuilder()
			.setCustomId(`GW_BYE_${giveawayID}`)
			.setLabel('Leave Giveaway')
			.setStyle(ButtonStyle.Secondary)
	];
}

function makeGiveawayRepeatButton(giveawayID: string) {
	return new ButtonBuilder()
		.setCustomId(`GW_REP_${giveawayID}`)
		.setLabel('Repeat This Giveaway')
		.setEmoji({ id: EmojiId.MoneyBag })
		.setStyle(ButtonStyle.Danger);
}

export const giveawayCommand = defineCommand({
	name: 'giveaway',
	flags: ['REQUIRES_LOCK'],
	description: 'Giveaway items from your bank to other players.',
	attributes: {
		requiresMinion: true,
		examples: ['/giveaway start duration:1h items:10 trout, 5 coal']
	},
	options: [
		{
			type: 'Subcommand',
			name: 'start',
			description: 'Start a giveaway.',
			options: [
				{
					type: 'String',
					name: 'duration',
					description: 'The duration of the giveaway (e.g. 1h, 1d).',
					required: true
				},
				{
					type: 'String',
					name: 'items',
					description: 'The items you want to giveaway.',
					required: false
				},
				{
					type: 'String',
					name: 'search',
					description: 'A search query for items in your bank to giveaway.',
					required: false
				},
				{
					type: 'String',
					name: 'filter',
					description: 'The filter you want to use.',
					required: false,
					autocomplete: cachedAutocomplete({
						async load({ getUser }) {
							const user = await getUser();
							const tradeableItems = parseBank({
								inputBank: user.bankWithGP,
								excludeItems: user.user.favoriteItems,
								user,
								filters: ['tradeables']
							}).items();
							return { user, tradeableItems };
						},
						match({ user, tradeableItems }, { value, options }) {
							if (options.items) return [];
							const query = value?.toLowerCase() ?? '';
							const search = options.search?.toLowerCase();
							const matchingItemIds = search
								? new Set(
										tradeableItems
											.filter(([item]) => item.name.toLowerCase().includes(search))
											.map(([item]) => item.id)
									)
								: undefined;
							return filterableTypes
								.filter(
									filter =>
										filter.name.toLowerCase().includes(query) &&
										(!matchingItemIds || filter.items(user).some(id => matchingItemIds.has(id)))
								)
								.sort((a, b) => baseFilters.indexOf(b) - baseFilters.indexOf(a))
								.map(filter => ({ name: filter.name, value: filter.aliases[0] ?? filter.name }));
						}
					})
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'list',
			description: 'List giveaways active in this server.',
			options: []
		}
	],
	run: async ({ options, user, guildId, interaction, channelId }): CommandResponse => {
		if (user.isIronman) return 'You cannot do giveaways!';

		let maxGiveaways = 10;
		const cyrFan = user.bitfield.includes(BitField.OriginalCyrSupporter);
		const perkTier = await user.fetchPerkTier();
		if (cyrFan) {
			if (perkTier >= 2) maxGiveaways += 5 * (perkTier - 1);
		} else if (perkTier >= 3) {
			maxGiveaways += 5 * (perkTier - 2);
		}

		if (options.start) {
			const existingGiveaways = await prisma.giveaway.findMany({
				where: {
					user_id: user.id,
					completed: false
				}
			});
			if (existingGiveaways.length >= maxGiveaways && !userHasUnlimitedGiveaways(user)) {
				return `You cannot have more than ${cyrFan ? Emoji.Seer : ''} ${maxGiveaways} giveaways active at a time.`;
			}

			if (!guildId && !interaction.guildId) {
				return 'You cannot make a giveaway outside a server.';
			}
			const guild_id = guildId ?? interaction.guildId ?? undefined;

			const bank = parseBank({
				inputStr: options.start.items,
				inputBank: user.bankWithGP,
				excludeItems: user.user.favoriteItems,
				user,
				search: options.start.search,
				filters: [options.start.filter, 'tradeables'],
				maxSize: 70
			});

			if (bank.items().some(i => isSuperUntradeable(i[0]))) {
				return 'You are trying to sell unsellable items.';
			}

			if (!user.bankWithGP.has(bank)) {
				return "You don't own those items.";
			}

			if (bank.items().some(i => !itemIsTradeable(i[0].id, true))) {
				return "You can't giveaway untradeable items.";
			}

			if (interaction) {
				await interaction.confirmation(
					`Are you sure you want to do a giveaway with these items? You cannot cancel the giveaway or retrieve the items back afterwards: ${bank}`
				);
			}

			const ms = parseDuration(options.start.duration);
			if (!ms || ms > Time.Day * 7 || ms < Time.Second * 5) {
				return 'Your giveaway cannot last longer than 7 days, or be faster than 5 seconds.';
			}
			const finishDate = new Date(Date.now() + ms);

			await user.sync();
			if (!user.bankWithGP.has(bank)) {
				return "You don't own those items.";
			}

			if (bank.length === 0) {
				return 'You cannot have a giveaway with no items in it.';
			}

			const message = await globalClient.sendMessage(channelId, {
				content: generateGiveawayContent(user.id, finishDate, []),
				files: [
					await makeBankImage({
						bank,
						title: `${user?.username ?? user.username}'s Giveaway`
					})
				],
				allowedMentions: { users: [user.id] }
			});
			if (!message) {
				return `There was an error sending the giveaway message. Please ensure I have permission to send messages and attach files in <#${channelId}>.`;
			}

			try {
				const giveaway = await prisma.giveaway.create({
					data: {
						id: message.id,
						guild_id,
						channel_id: channelId.toString(),
						start_date: new Date(),
						finish_date: finishDate,
						completed: false,
						loot: bank.toJSON(),
						user_id: user.id,
						duration: ms,
						message_id: message.id,
						users_entered: []
					}
				});
				giveawayCache.set(giveaway.id, giveaway);
			} catch (err: unknown) {
				Logging.logError(err as Error, {
					user_id: user.id,
					giveaway: bank.toString()
				});
				return 'Error starting giveaway.';
			}

			await user.removeItemsFromBank(bank);

			if (bank.has('Coins')) {
				await ClientSettings.addToGPTaxBalance(user, bank.amount('Coins'));
			}

			try {
				await globalClient.editMessage(channelId, message.id, {
					components: makeGiveawayButtons(message.id)
				});
			} catch (err) {
				Logging.logError(err as Error, {
					user_id: user.id,
					giveaway_id: message.id,
					message_id: message.id
				});
			}

			return {
				content: 'Giveaway started.',
				ephemeral: true,
				components: [makeGiveawayRepeatButton(message.id)]
			};
		}

		if (options.list) {
			if (!guildId) {
				return 'You cannot list giveaways outside a server.';
			}

			const giveaways = await prisma.giveaway.findMany({
				where: {
					guild_id: guildId,
					completed: false
				},
				orderBy: {
					finish_date: 'asc'
				}
			});

			if (giveaways.length === 0) {
				return {
					content: 'There are no active giveaways in this server.',
					ephemeral: true
				};
			}

			function getEmoji(giveaway: Giveaway) {
				if (giveaway.user_id === user.id || giveaway.users_entered.includes(user.id)) {
					return Emoji.Green;
				}
				return Emoji.RedX;
			}

			const perkTier = await user.fetchPerkTier();

			const lines = giveaways.map(
				(g: Giveaway) =>
					`${
						perkTier >= patronFeatures.ShowEnteredInGiveawayList.tier ? `${getEmoji(g)} ` : ''
					}[${toKMB(marketPriceOfBank(new Bank(g.loot as ItemBank)))} giveaway ending ${time(
						g.finish_date,
						'R'
					)}](${messageLink(g.channel_id, g.message_id)})`
			);

			const pages = chunk(lines, 10).map(chunkLines => ({
				embeds: [new EmbedBuilder().setDescription(chunkLines.join('\n'))]
			}));

			return interaction.makePaginatedMessage({ pages, ephemeral: true });
		}
		return 'Invalid subcommand.';
	}
});
