import { WebSocketShardStatus } from '@discordjs/ws';
import { ButtonBuilder, ButtonStyle, dateFm, EmbedBuilder, escapeMarkdown } from '@oldschoolgg/discord';
import type { GearSetup } from '@oldschoolgg/gear';
import {
	calcPerHour,
	calcWhatPercent,
	cleanString,
	formatDuration,
	noOp,
	notEmpty,
	sleep,
	Time,
	uniqueArr
} from '@oldschoolgg/toolkit';
import { isValidDiscordSnowflake } from '@oldschoolgg/util';
import { gracefulExit } from 'exit-hook';
import { Bank, type ItemBank, Items, toKMB } from 'oldschooljs';

import { economy_transaction_type } from '@/prisma/main/enums.js';
import type { ClientStorage } from '@/prisma/main.js';
import {
	ADMIN_COMMAND_NAME,
	autocompleteCommandPaths,
	commandPathIndex,
	findCommandPath
} from '@/discord/commands/commandPaths.js';
import { adminBitfieldOption, bulkUpdateCommands, choicesOf, itemOption } from '@/discord/index.js';
import { MessageBuilder } from '@/discord/MessageBuilder.js';
import {
	bitfieldCanUserManipulate,
	changeBitFieldForUser,
	getBitFieldData,
	listBitFields
} from '@/lib/bitFieldUtils.js';
import { giveawayCache } from '@/lib/cache.js';
import { BadgesEnum, BitField, badges, Channel, globalConfig, META_CONSTANTS } from '@/lib/constants.js';
import { GrandExchange } from '@/lib/grandExchange.js';
import { syncCustomPrices } from '@/lib/preStartup.js';
import { countUsersWithItemInCl } from '@/lib/rawSql.js';
import { sorts } from '@/lib/sorts.js';
import { generateGiveawayContent } from '@/lib/util/giveaway.js';
import { makeBankImage } from '@/lib/util/makeBankImage.js';
import { parseBank } from '@/lib/util/parseStringBank.js';

export const gifs = [
	'https://tenor.com/view/angry-stab-monkey-knife-roof-gif-13841993',
	'https://gfycat.com/serenegleamingfruitbat',
	'https://tenor.com/view/monkey-monito-mask-gif-23036908'
];

async function allEquippedPets() {
	const pets = await prisma.$queryRawUnsafe<
		{ pet: number; qty: number }[]
	>(`SELECT "minion.equippedPet" AS pet, COUNT("minion.equippedPet")::int AS qty
FROM users
WHERE "minion.equippedPet" IS NOT NULL
GROUP BY "minion.equippedPet"
ORDER BY qty DESC;`);
	const bank = new Bank();
	for (const { pet, qty } of pets) {
		bank.add(pet, qty);
	}
	return bank;
}

async function getAllTradedItems(giveUniques = false) {
	const economyTrans = await prisma.economyTransaction.findMany({
		where: {
			date: {
				gt: new Date(Date.now() - Time.Month)
			},
			type: economy_transaction_type.trade
		},
		select: {
			items_received: true,
			items_sent: true
		}
	});

	const total = new Bank();

	if (giveUniques) {
		for (const trans of economyTrans) {
			const bank = new Bank().add(trans.items_received as ItemBank).add(trans.items_sent as ItemBank);

			for (const item of bank.items()) {
				total.add(item[0].id);
			}
		}
	} else {
		for (const trans of economyTrans) {
			total.add(trans.items_received as ItemBank);
			total.add(trans.items_sent as ItemBank);
		}
	}

	return total;
}

function formatShardAckAge(lastAckAt?: number) {
	if (!lastAckAt) return 'never';
	const diff = Date.now() - lastAckAt;
	if (diff < Time.Day) {
		return `${Math.max(0, Math.floor(diff / Time.Second))}s`;
	}
	return formatDuration(diff);
}

function formatShardLatency(latency: number | null) {
	if (latency === null) return '-';
	if (!Number.isFinite(latency)) return 'timed out';
	return `${latency}ms`;
}

function buildShardStatusResponse(
	report: Awaited<ReturnType<typeof globalClient.getShardStatusReport>>,
	options: { minimal?: boolean; shard?: number }
) {
	const filteredReport =
		typeof options.shard === 'number' ? report.filter(entry => entry.shardId === options.shard) : report;

	if (typeof options.shard === 'number' && filteredReport.length === 0) {
		return `Shard \`${options.shard}\` was not found in the current shard status report.`;
	}

	const statusEmojis = {
		ready: '\u{1F7E2}',
		unhealthy: '\u26A0\uFE0F',
		dead: '\u{1F534}',
		failed: '\u2620\uFE0F'
	};
	const total = report.length;
	const ready = filteredReport.filter(i => i.status === WebSocketShardStatus.Ready).length;
	const failed = filteredReport.filter(i => i.health.label === 'failed').length;
	const unhealthy = filteredReport.filter(i => i.health.isUnhealthy).length;
	const dead = filteredReport.filter(i => i.health.isDead).length;
	const overview = `Shards: ${total} total, ${ready} ready, ${failed} failed, ${unhealthy} unhealthy, ${dead} dead`;
	const lines = filteredReport.map(entry => {
		let emoji = statusEmojis.ready;
		if (entry.health.isUnhealthy) emoji = statusEmojis.unhealthy;
		if (entry.health.isDead) emoji = statusEmojis.dead;
		if (entry.health.label === 'failed') emoji = statusEmojis.failed;
		if (options.minimal) {
			return `${entry.shardId},${emoji},${entry.statusName}`;
		}
		const avg = formatShardLatency(entry.health.avgLatency);
		const last = formatShardLatency(entry.health.lastLatency);
		const lastAck = formatShardAckAge(entry.stats?.lastAckAt);
		return `${entry.shardId}: ${emoji} ${entry.health.label} | ${entry.statusName} | avg=${avg} | last=${last} | ack=${lastAck}`;
	});
	const details = lines.join('\n');
	const fullOutput = [overview, details].filter(Boolean).join('\n');

	if (fullOutput.length <= 1800) {
		return fullOutput;
	}

	if (fullOutput.length <= 4000) {
		return {
			content: overview,
			embeds: [new EmbedBuilder().setDescription(details)]
		};
	}

	return {
		content: overview,
		files: [{ buffer: Buffer.from(fullOutput), name: 'shard-status.txt' }]
	};
}

const viewableThings: {
	name: string;
	run: (clientSettings: ClientStorage) => Promise<Bank | SendableMessage>;
}[] = [
	{
		name: 'Total Banks From All Blacklisted Players',
		run: async () => {
			const blacklisted = await roboChimpClient.blacklistedEntity.findMany({
				where: { type: 'user' },
				select: { id: true }
			});
			const users = await prisma.user.findMany({
				where: { id: { in: blacklisted.map(({ id }) => String(id)) } },
				select: { GP: true, bank: true }
			});
			const totalBank = new Bank();
			let totalGP = 0n;
			for (const user of users) {
				totalBank.add(user.bank as ItemBank);
				totalGP += user.GP;
			}
			if (totalGP > BigInt(Number.MAX_SAFE_INTEGER) || totalGP < BigInt(Number.MIN_SAFE_INTEGER)) {
				throw new Error("Blacklisted players' GP exceeds the safe integer range.");
			}
			totalBank.add('Coins', Number(totalGP));
			return { files: [await makeBankImage({ bank: totalBank, title: "Blacklisted Players' Bank" })] };
		}
	},
	{
		name: 'ToB Cost',
		run: async clientSettings => {
			return new Bank(clientSettings.tob_cost as ItemBank);
		}
	},
	{
		name: 'All Equipped Items',
		run: async () => {
			const res = await prisma.$queryRaw<Record<string, GearSetup | null>[]>`SELECT "gear.melee",
"gear.mage",
"gear.range",
"gear.misc",
"gear.skilling",
"gear.wildy",
"gear.fashion",
"gear.other"
FROM users
WHERE last_command_date > now() - INTERVAL '1 weeks'
AND ("gear.melee" IS NOT NULL OR
"gear.mage" IS NOT NULL OR
"gear.range" IS NOT NULL OR
"gear.misc" IS NOT NULL OR
"gear.skilling" IS NOT NULL OR
"gear.wildy" IS NOT NULL OR
"gear.fashion" IS NOT NULL OR
"gear.other" IS NOT NULL);`;
			const bank = new Bank();
			for (const user of res) {
				for (const gear of Object.values(user)
					.flatMap(i => (i === null ? [] : Object.values(i)))
					.filter(notEmpty)) {
					const item = Items.getItem(gear.item);
					if (item) {
						bank.add(gear.item, gear.quantity);
					}
				}
			}
			return bank;
		}
	},
	{
		name: 'Most Traded Items (30d, Total Volume)',
		run: async () => {
			const items = await getAllTradedItems();
			return {
				content: items
					.items()
					.sort(sorts.quantity)
					.slice(0, 10)
					.map((i, index) => `${++index}. ${i[0].name} - ${i[1].toLocaleString()}x traded`)
					.join('\n')
			};
		}
	},
	{
		name: 'Most Traded Items (30d, Unique trades)',
		run: async () => {
			const items = await getAllTradedItems(true);
			return {
				content: items
					.items()
					.sort(sorts.quantity)
					.slice(0, 10)
					.map((i, index) => `${++index}. ${i[0].name} - Traded ${i[1].toLocaleString()}x times`)
					.join('\n')
			};
		}
	},
	{
		name: 'Economy Bank',
		run: async () => {
			const [blowpipeRes, totalGP, result] = await prisma.$transaction([
				prisma.$queryRawUnsafe<
					{ scales: number; dart: number; qty: number }[]
				>(`SELECT (blowpipe->>'scales')::int AS scales, (blowpipe->>'dartID')::int AS dart, (blowpipe->>'dartQuantity')::int AS qty
FROM users
WHERE blowpipe iS NOT NULL and (blowpipe->>'dartQuantity')::int != 0;`),
				prisma.$queryRawUnsafe<{ sum: number }[]>('SELECT SUM("GP") FROM users;'),
				prisma.$queryRawUnsafe<{ banks: ItemBank }[]>(`SELECT
				json_object_agg(itemID, itemQTY)::jsonb as banks
			 from (
				select key as itemID, sum(value::bigint) as itemQTY
				from users
				cross join json_each_text(bank)
				group by key
			 ) s;`)
			]);
			const totalBank: ItemBank = result[0].banks;
			const economyBank = new Bank(totalBank);
			economyBank.add('Coins', totalGP[0].sum);

			const allPets = await allEquippedPets();
			economyBank.add(allPets);

			for (const { dart, scales, qty } of blowpipeRes) {
				economyBank.add("Zulrah's scales", scales);
				economyBank.add(dart, qty);
			}
			return {
				files: [
					await makeBankImage({ bank: economyBank }),
					{
						name: 'bank.json',
						buffer: Buffer.from(JSON.stringify(economyBank.toJSON(), null, 4))
					}
				]
			};
		}
	},
	{
		name: 'Equipped Pets',
		run: async () => {
			return allEquippedPets();
		}
	},
	{
		name: 'Most Active',
		run: async () => {
			const res = await prisma.$queryRawUnsafe<{ num: number; username: string }[]>(`
SELECT sum(duration)::int as num, users.username, user_id
FROM activity
INNER JOIN users on users.id = activity.user_id::text
WHERE start_date > now() - interval '2 days'
GROUP BY user_id, users.username
ORDER BY num DESC
LIMIT 10;
`);
			return {
				content: `Most Active Users in past 48h\n${res
					.map((i, ind) => `${ind + 1} ${i.username}: ${formatDuration(i.num)}`)
					.join('\n')}`
			};
		}
	},
	{
		name: 'Grand Exchange',
		run: async () => {
			const settings = await GrandExchange.fetchData();

			const allTx: string[][] = [];
			const allTransactions = await prisma.gETransaction.findMany({
				orderBy: {
					created_at: 'desc'
				}
			});
			if (allTransactions.length > 0) {
				allTx.push(Object.keys(allTransactions[0]));
				for (const tx of allTransactions) {
					allTx.push(Object.values(tx).map(i => i.toString()));
				}
			}

			const allLi: string[][] = [];
			const allListings = await prisma.gEListing.findMany({
				orderBy: {
					created_at: 'desc'
				}
			});
			if (allListings.length > 0) {
				allLi.push(Object.keys(allListings[0]));
				for (const tx of allListings) {
					allLi.push(Object.values(tx).map(i => (i === null ? '' : i.toString())));
				}
			}

			const buyLimitInterval = GrandExchange.getInterval();
			return {
				content: `**Grand Exchange Data**

The next buy limit reset is at: ${dateFm(buyLimitInterval.end)}, it resets every ${formatDuration(
					GrandExchange.config.buyLimit.interval
				)}.
**Tax Rate:** ${GrandExchange.config.tax.rate()}%
**Tax Cap (per item):** ${toKMB(GrandExchange.config.tax.cap())}
**Total GP Removed From Taxation:** ${settings.totalTax.toLocaleString()} GP
**Total Tax GP G.E Has To Spend on Item Sinks:** ${settings.taxBank.toLocaleString()} GP
`,
				files: [
					await makeBankImage({
						bank: await GrandExchange.fetchOwnedBank(),
						title: 'Items in the G.E'
					}),
					{
						name: 'transactions.txt',
						buffer: Buffer.from(allTx.map(i => i.join('\t')).join('\n'))
					},
					{
						name: 'listings.txt',
						buffer: Buffer.from(allLi.map(i => i.join('\t')).join('\n'))
					}
				]
			};
		}
	},
	{
		name: 'Buy GP Sinks',
		run: async () => {
			const result = await prisma.$queryRawUnsafe<{ item_id: string; total_gp_spent: bigint }[]>(`SELECT
  key AS item_id,
  sum((cost_gp / total_items) * value::integer) AS total_gp_spent
FROM
  buy_command_transaction,
  json_each_text(loot_bank),
  (SELECT id, sum(value::integer) as total_items FROM buy_command_transaction, json_each_text(loot_bank) GROUP BY id) subquery
WHERE
  buy_command_transaction.id = subquery.id
GROUP BY
  key
ORDER BY
  total_gp_spent DESC
LIMIT
  20;
`);

			return {
				content: result
					.map(
						(row, index) =>
							`${index + 1}. ${
								Items.getOrThrow(Number(row.item_id)).name
							} - ${row.total_gp_spent.toLocaleString()} GP`
					)
					.join('\n')
			};
		}
	},
	{
		name: 'Sell GP Sources',
		run: async () => {
			const result = await prisma.$queryRawUnsafe<
				{ item_id: number; gp: number }[]
			>(`select item_id, sum(gp_received) as gp
from bot_item_sell
group by item_id
order by gp desc
limit 80;
`);

			const totalGPGivenOut = await prisma.$queryRawUnsafe<
				{ total_gp_given_out: number }[]
			>(`select sum(gp_received) as total_gp_given_out
from bot_item_sell;`);

			return {
				files: [
					{
						name: 'output.txt',
						buffer: Buffer.from(
							result
								.map(
									(row, index) =>
										`${index + 1}. ${
											Items.getOrThrow(Number(row.item_id)).name
										} - ${row.gp.toLocaleString()} GP (${calcWhatPercent(
											row.gp,
											totalGPGivenOut[0].total_gp_given_out
										).toFixed(1)}%)`
								)
								.join('\n')
						)
					}
				]
			};
		}
	},
	{
		name: 'Max G.E Slot users',
		run: async () => {
			const res = await prisma.$queryRawUnsafe<{ user_id: string; slots_used: number }[]>(`
SELECT user_id, COUNT(*)::int AS slots_used
FROM ge_listing
WHERE cancelled_at IS NULL AND fulfilled_at IS NULL
GROUP BY user_id
HAVING COUNT(*) >= 3
ORDER BY slots_used DESC;
`);
			let usersUsingAllSlots = 0;
			for (const row of res) {
				const user = await mUserFetch(row.user_id);
				const { slots } = await GrandExchange.calculateSlotsOfUser(user);
				if (row.slots_used >= slots) usersUsingAllSlots++;
			}
			return {
				content: `There are ${usersUsingAllSlots}x users using all their G.E slots.`
			};
		}
	}
];

function formatAutocompleteOptions(options: NonNullable<StringAutoComplete['rawOptions']>, depth = 0): string[] {
	return options.flatMap(option => {
		const name = `**${escapeMarkdown(option.name)}**`;
		const prefix = `${'　'.repeat(depth)}${'focused' in option && option.focused ? `__${name}__` : name}`;
		if ('options' in option && option.options)
			return [prefix, ...formatAutocompleteOptions(option.options, depth + 1)];
		return [`${prefix} = ${'value' in option ? escapeMarkdown(JSON.stringify(option.value) ?? 'undefined') : '—'}`];
	});
}

async function testAutocomplete({ value, userId, channelId, rawOptions }: StringAutoComplete) {
	if (!globalConfig.adminUserIDs.includes(userId)) return [];
	if (channelId && rawOptions) {
		void globalClient
			.sendMessageOrWebhook(channelId, {
				content: formatAutocompleteOptions(rawOptions).join('\n'),
				allowedMentions: { parse: [], users: [], roles: [] }
			})
			.catch(error => Logging.logError(error));
	}
	const suggestion = value.trim().slice(0, 100);
	return suggestion ? [{ name: suggestion, value: suggestion }] : [];
}

function badgeAutocomplete(action: 'add' | 'remove') {
	return async ({ value, options, guildId, userId }: StringAutoComplete) => {
		if (!guildId || (globalConfig.isProduction && guildId !== globalConfig.supportServerID)) return [];
		const targetId = options.user;
		if (!targetId || !isValidDiscordSnowflake(targetId)) return [];
		if (options[action === 'add' ? 'remove' : 'add']) return [];

		if (!globalConfig.adminUserIDs.includes(userId)) {
			const moderator = await prisma.user.findUnique({
				where: { id: userId },
				select: { bitfield: true }
			});
			if (!moderator?.bitfield.includes(BitField.Moderator)) return [];
		}

		const target = await prisma.user.findUnique({
			where: { id: targetId },
			select: { badges: true }
		});
		const query = value?.toLowerCase() ?? '';
		return Object.entries(BadgesEnum)
			.filter(
				([name, badgeId]) =>
					name.toLowerCase().includes(query) &&
					Boolean(target?.badges.includes(badgeId)) === (action === 'remove')
			)
			.map(([name]) => ({ name, value: name }));
	};
}

export const adminCommand = defineCommand({
	name: ADMIN_COMMAND_NAME,
	description: 'Admin tools',
	guildId: globalConfig.supportServerID,
	options: [
		...(globalConfig.isProduction
			? []
			: ([
					// Dev-only commands:
					{
						type: 'Subcommand',
						name: 'test_autocomplete',
						description: 'Show the raw options sent on each autocomplete request.',
						options: [
							{
								type: 'String',
								name: 'first',
								description: 'First text field',
								autocomplete: testAutocomplete
							},
							{
								type: 'String',
								name: 'second',
								description: 'Second text field',
								autocomplete: testAutocomplete
							},
							{
								type: 'String',
								name: 'choice',
								description: 'Static choice',
								choices: choicesOf(['One', 'Two', 'Three'])
							},
							{ type: 'User', name: 'user', description: 'Discord user' }
						]
					},
					{
						type: 'Subcommand',
						name: 'test_big_message',
						description: 'Test delivery of a long command response.',
						options: [
							{
								type: 'Boolean',
								name: 'ephemeral',
								description: 'Make the returned message ephemeral.',
								required: false
							},
							{
								type: 'Boolean',
								name: 'confirm',
								description: 'Ask for confirmation first.',
								required: false
							},
							{ type: 'Boolean', name: 'reply', description: 'Reply before returning.', required: false },
							{
								type: 'Boolean',
								name: 'reply_ephemeral',
								description: 'Reply ephemerally before returning.',
								required: false
							}
						]
					}
				] as const)),
		{
			type: 'Subcommand',
			name: 'shut_down',
			description: 'Shut down the bot without rebooting.'
		},
		{
			type: 'Subcommand',
			name: 'sync_commands',
			description: 'Sync commands',
			options: []
		},
		{
			type: 'SubcommandGroup',
			name: 'system',
			description: 'System controls.',
			options: [
				{
					type: 'Subcommand',
					name: 'shard_status',
					description: 'Show shard health and latency.',
					options: [
						{
							type: 'Integer',
							name: 'shard',
							description: 'Show only a specific shard.',
							required: false,
							min_value: 0
						},
						{
							type: 'Boolean',
							name: 'minimal',
							description: 'Show a compact CSV-style shard list.',
							required: false
						}
					]
				},
				{
					type: 'Subcommand',
					name: 'shard_restart',
					description: 'Reconnect shards.',
					options: [
						{
							type: 'String',
							name: 'group',
							description: 'Which shards to reconnect.',
							required: false,
							choices: [
								{ name: 'unhealthy', value: 'unhealthy' },
								{ name: 'all', value: 'all' },
								{ name: 'dead', value: 'dead' }
							]
						},
						{
							type: 'Integer',
							name: 'which',
							description: 'Specific shard number from the latest shard_status output.',
							required: false,
							min_value: 0
						}
					]
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'item_stats',
			description: 'item stats',
			options: [{ ...itemOption(), required: true }]
		},
		{
			type: 'Subcommand',
			name: 'allow_giveaway_irons',
			description: 'Allow ironmen to join a giveaway.',
			options: [
				{
					type: 'String',
					name: 'message_id',
					description: 'The giveaway message ID.',
					required: true
				}
			]
		},
		//
		{
			type: 'Subcommand',
			name: 'cancel_task',
			description: 'Cancel a users task',
			options: [
				{
					type: 'User',
					name: 'user',
					description: 'The user',
					required: true
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'clear_busy',
			description: 'Make a user not busy',
			options: [
				{
					type: 'User',
					name: 'user',
					description: 'The user',
					required: true
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'bypass_age',
			description: 'Bypass age for a user',
			options: [
				{
					type: 'User',
					name: 'user',
					description: 'The user',
					required: true
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'badges',
			description: 'Manage badges of a user',
			options: [
				{
					type: 'User',
					name: 'user',
					description: 'The user',
					required: true
				},
				{
					type: 'String',
					name: 'add',
					description: 'The badge to add',
					required: false,
					autocomplete: badgeAutocomplete('add')
				},
				{
					type: 'String',
					name: 'remove',
					description: 'The badge to remove',
					required: false,
					autocomplete: badgeAutocomplete('remove')
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'command',
			description: 'Enable/disable commands',
			options: [
				{
					type: 'String',
					name: 'disable',
					description: 'The command path to disable, such as gear:pet:change',
					required: false,
					autocomplete: async ({ value }: StringAutoComplete) => {
						const disabledCommands = await Cache.getDisabledCommands();
						return autocompleteCommandPaths(commandPathIndex, value, disabledCommands, 'disable');
					}
				},
				{
					type: 'String',
					name: 'enable',
					description: 'The command path to enable, such as gear:pet:change',
					required: false,
					autocomplete: async ({ value }: StringAutoComplete) => {
						const disabledCommands = await Cache.getDisabledCommands();
						return autocompleteCommandPaths(commandPathIndex, value, disabledCommands, 'enable');
					}
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'set_price',
			description: 'Set a custom price for an item.',
			options: [
				{ ...itemOption(), required: true },
				{
					type: 'Integer',
					name: 'price',
					description: 'The price to set',
					required: true,
					min_value: 1
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'bitfield',
			description: 'Manage bitfield of a user',
			options: [
				{
					type: 'User',
					name: 'user',
					description: 'The user',
					required: true
				},
				{
					...adminBitfieldOption,
					name: 'add',
					description: 'The bitfield to add'
				},
				{
					...adminBitfieldOption,
					name: 'remove',
					description: 'The bitfield to remove'
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'ltc',
			description: 'Export loot tracker statistics, optionally for a specific item.',
			options: [
				{
					...itemOption(),
					name: 'item',
					description: 'The item.',
					required: false
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'view',
			description: 'View bot economy, equipment, and activity reports.',
			options: [
				{
					type: 'String',
					name: 'thing',
					description: 'The thing',
					required: true,
					choices: viewableThings.map(i => ({ name: i.name, value: i.name }))
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'give_items',
			description: 'Spawn items for a user',
			options: [
				{
					type: 'User',
					name: 'user',
					description: 'The user',
					required: true
				},
				{
					type: 'String',
					name: 'items',
					description: 'The items to give',
					required: true
				},
				{
					type: 'String',
					name: 'reason',
					description: 'The reason'
				}
			]
		}
	],
	run: async ({ options, userId, interaction, guildId, rng }) => {
		const bigMessageTest = 'test_big_message' in options ? options.test_big_message : undefined;
		await interaction.defer({ ephemeral: Boolean(bigMessageTest?.reply_ephemeral) });

		const adminUser = await mUserFetch(userId);
		const isAdmin = adminUser.isAdmin;
		const isMod = isAdmin || adminUser.isMod;
		const isGameHacker = isAdmin || adminUser.isGameHacker;
		if (!guildId || !isMod || (globalConfig.isProduction && guildId.toString() !== globalConfig.supportServerID)) {
			return rng.pick(gifs);
		}
		if (!globalConfig.isProduction && 'test_autocomplete' in options && options.test_autocomplete) {
			return isAdmin
				? 'Autocomplete diagnostics were sent while you typed.'
				: 'Only admins can use this command.';
		}
		if (!globalConfig.isProduction && bigMessageTest) {
			if (!isAdmin) return 'Only admins can use this command.';
			const test = bigMessageTest;
			if (test.confirm) await interaction.confirmation('Confirm the long message delivery test.');
			if (test.reply || test.reply_ephemeral) await interaction.reply('Initial test reply.');
			let content = 'Rune dragon cabbage goblin adventurer. '.repeat(140).slice(0, 5000);
			for (const [offset, marker] of [
				[0, '11111111111'],
				[2200, '2222222222'],
				[4300, '33333333']
			] as const) {
				content = content.slice(0, offset) + marker + content.slice(offset + marker.length);
			}
			return {
				content,
				ephemeral: test.ephemeral === true,
				files: [{ name: 'test.txt', buffer: Buffer.from('Test attachment.') }],
				embeds: [new EmbedBuilder().setDescription('Test embed.')],
				components: [
					new ButtonBuilder()
						.setCustomId('TEST_BIG_MESSAGE_ONE')
						.setLabel('One')
						.setStyle(ButtonStyle.Primary),
					new ButtonBuilder()
						.setCustomId('TEST_BIG_MESSAGE_TWO')
						.setLabel('Two')
						.setStyle(ButtonStyle.Secondary)
				]
			};
		}

		/**
		 *
		 * Mod Only Commands
		 *
		 */
		if (options.cancel_task) {
			const { user } = options.cancel_task.user;
			await ActivityManager.cancelActivity(user.id);
			return 'Done.';
		}
		if (options.clear_busy) {
			const { user } = options.clear_busy.user;
			const isBusy = await Cache.getUserLockStatus(user.id);
			if (!isBusy) return `${user.username} isn't busy.`;
			await Cache.setUserLockStatus(user.id, 'unlocked');
			return `Cleared busy for ${user.username}.`;
		}

		if (options.badges) {
			if ((!options.badges.remove && !options.badges.add) || (options.badges.add && options.badges.remove)) {
				return Object.entries(badges)
					.map(entry => `**${entry[1]}:** ${entry[0]}`)
					.join('\n');
			}
			const badgeInput = options.badges.remove ?? options.badges.add;
			const action: 'add' | 'remove' = !options.badges.remove ? 'add' : 'remove';
			const badge: [string, number] | undefined = Object.entries(BadgesEnum).find(i => i[0] === badgeInput);
			if (!badge) return 'Invalid badge.';
			const [badgeName, badgeID] = badge;

			const userToUpdateBadges = await mUserFetch(options.badges.user.user.id);
			let newBadges = [...userToUpdateBadges.user.badges];

			if (action === 'add') {
				if (newBadges.includes(badgeID)) return "Already has this badge, so you can't add it O_o";
				newBadges.push(badgeID);
			} else {
				if (!newBadges.includes(badgeID)) return "Doesn't have this badge, so you can't remove it o_O";
				newBadges = newBadges.filter(i => i !== badgeID);
			}

			await userToUpdateBadges.update({
				badges: uniqueArr(newBadges)
			});

			return `${action === 'add' ? 'Added' : 'Removed'} ${badgeName} ${badges[badgeID]} badge to ${
				options.badges.user.user.username
			}.`;
		}

		if (options.bypass_age) {
			const userToBypassAge = await mUserFetch(options.bypass_age.user.user.id);
			if (userToBypassAge.bitfield.includes(BitField.BypassAgeRestriction)) {
				return 'This user is already bypassed.';
			}
			await userToBypassAge.update({
				bitfield: {
					push: BitField.BypassAgeRestriction
				}
			});
			return `Bypassed age restriction for ${options.bypass_age.user.user.username}.`;
		}

		if (options.command) {
			const { disable, enable } = options.command;
			if ((disable === undefined) === (enable === undefined)) return 'Specify either enable or disable.';
			const path = (disable ?? enable ?? '').trim().toLowerCase();
			if (path === ADMIN_COMMAND_NAME || path.startsWith(`${ADMIN_COMMAND_NAME}:`)) {
				return 'The `/admin` command and its subcommands are always enabled.';
			}
			if (!findCommandPath(commandPathIndex, path)) return "That's not a valid command path.";

			const disabling = disable !== undefined;
			const changed = await Cache.setCommandDisabled(path, disabling);
			if (!changed) return `\`${path}\` is already ${disabling ? 'disabled' : 'enabled'}.`;
			return `${disabling ? 'Disabled' : 'Enabled'} \`${path}\`.`;
		}
		if (options.set_price) {
			const item = Items.getItem(options.set_price.item);
			if (!item) return 'Invalid item.';
			const { price } = options.set_price;
			if (!price || price < 1 || price > 1_000_000_000) return 'Invalid price.';
			await interaction.confirmation(
				`Are you sure you want to set the price of \`${item.name}\`(ID: ${item.id}) to \`${price.toLocaleString()}\`?`
			);
			const settings = await ClientSettings.fetch({ custom_prices: true });
			const current = settings.custom_prices as ItemBank;
			const newPrices = { ...current, [item.id]: price };
			await ClientSettings.update({
				custom_prices: newPrices
			});
			await syncCustomPrices();
			return `Set the price of \`${item.name}\` to \`${price.toLocaleString()}\`.`;
		}

		if (options.bitfield) {
			const { bitfield: bitOpts } = options;
			if (!bitOpts.add && !bitOpts.remove) {
				return 'you must choose a valid bitfield from either add or remove';
			}
			const bitInput = bitOpts.add ?? bitOpts.remove!;
			const user = await mUserFetch(options.bitfield.user.user.id);
			const bit = getBitFieldData(bitInput);
			const action: 'add' | 'remove' = bitOpts.add ? 'add' : 'remove';
			if (!bit) return listBitFields(adminUser);
			const canManipulate = bitfieldCanUserManipulate({ user: adminUser, bit, target: user });
			if (canManipulate !== true) return canManipulate;
			return changeBitFieldForUser(user, bit.bit, action);
		}

		if (options.shut_down) {
			await ClientSettings.update({ shutdown: false });
			globalClient.isShuttingDown = true;
			const timer = Time.Second * 30;
			await interaction.reply({
				content: `Shutting down in ${dateFm(new Date(Date.now() + timer))}.`
			});
			await Promise.all([sleep(timer), GrandExchange.queue.onIdle()]);
			await globalClient
				.sendMessage(Channel.GeneralChannel, {
					content: `I am shutting down! Goodbye :(

${META_CONSTANTS.RENDERED_STR}`
				})
				.catch(noOp);
			gracefulExit(0);
			return 'Turning off...';
		}
		if (options.system) {
			const { shard_status: shardStatus, shard_restart: shardRestart } = options.system;
			if (shardStatus) {
				const report = await globalClient.getShardStatusReport();
				return buildShardStatusResponse(report, {
					minimal: shardStatus.minimal,
					shard: shardStatus.shard
				});
			}
			if (shardRestart) {
				if (typeof shardRestart.which === 'number') {
					await interaction.confirmation(`Reconnect shard \`${shardRestart.which}\`?`);
					const restartedShardId = await globalClient.restartShardByID(shardRestart.which);
					if (restartedShardId === null) {
						return `Shard \`${shardRestart.which}\` was not found in the current shard status report.`;
					}
					return `Reconnected shard: ${restartedShardId}`;
				}
				if (shardRestart.group) {
					const group = shardRestart.group as 'all' | 'dead' | 'unhealthy';
					await interaction.confirmation(`Reconnect shards matching \`${group}\`?`);
					const restarted = await globalClient.restartShards(group);
					if (restarted.length === 0) return `No ${group} shards found.`;
					return `Reconnected shards: ${restarted.join(', ')}`;
				}
				return 'You must specify either `which` (a shard number from `shard_status`) or `group`.';
			}

			return `Invalid System Command`;
		}

		/**
		 *
		 * Admin Only Commands
		 *
		 */
		if (!isGameHacker) {
			return rng.pick(gifs);
		}

		if (options.sync_commands) {
			await bulkUpdateCommands();
			return 'Done.';
		}

		if (options.allow_giveaway_irons) {
			const { message_id: messageID } = options.allow_giveaway_irons;
			if (!isValidDiscordSnowflake(messageID)) return 'Invalid message ID.';

			const giveaway = await prisma.giveaway.findFirst({ where: { message_id: messageID } });
			if (!giveaway) return 'No giveaway found for that message ID.';
			if (giveaway.completed) return 'That giveaway has already finished.';

			const updatedGiveaway = await prisma.giveaway.update({
				where: { id: giveaway.id },
				data: { allow_ironmen: true }
			});
			giveawayCache.set(updatedGiveaway.id, updatedGiveaway);

			await globalClient.editMessage(updatedGiveaway.channel_id, updatedGiveaway.message_id, {
				content: generateGiveawayContent(
					updatedGiveaway.user_id,
					updatedGiveaway.finish_date,
					updatedGiveaway.users_entered,
					updatedGiveaway.allow_ironmen
				)
			});
			return `Ironmen are now enabled for giveaway message ${updatedGiveaway.message_id}.`;
		}

		if (options.view) {
			const thing = viewableThings.find(i => i.name === options.view?.thing);
			if (!thing) return 'Invalid';
			const clientSettings = await ClientSettings.fetch();
			const res = await thing.run(clientSettings);
			if (!(res instanceof Bank)) return res;
			return new MessageBuilder().addBankImage({
				bank: res,
				title: thing.name,
				flags: thing.name === 'All Equipped Items' ? { sort: 'name' } : undefined
			});
		}

		if (options.give_items) {
			const items = parseBank({ inputStr: options.give_items.items, noDuplicateItems: true });
			const user = await mUserFetch(options.give_items.user.user.id);
			await interaction.confirmation(`Are you sure you want to give ${items} to ${user.usernameOrMention}?`);
			await globalClient.sendMessage(Channel.BotLogs, {
				content: `${adminUser.logName} sent \`${items}\` to ${user.logName} for ${
					options.give_items.reason ?? 'No reason'
				}`
			});

			if (!isAdmin) {
				await globalClient.sendDm(globalConfig.adminUserIDs[0], {
					content: `${adminUser.logName} spawned items for ${user.logName}: ${items}`
				});
			}

			await user.addItemsToBank({ items, collectionLog: false });
			return `Gave ${items} to ${user.mention}`;
		}

		if (options.item_stats) {
			const item = Items.getItem(options.item_stats.item);
			if (!item) return 'Invalid item.';
			const isIron = false;
			const ownedResult = await prisma.$queryRawUnsafe<
				{ qty: bigint }[]
			>(`SELECT SUM((bank->>'${item.id}')::int) as qty
FROM users
WHERE bank->>'${item.id}' IS NOT NULL;`);
			return `There are ${ownedResult[0].qty.toLocaleString()} ${item.name} owned by everyone.
There are ${await countUsersWithItemInCl(item.id, isIron)} ${isIron ? 'ironmen' : 'people'} with at least 1 ${
				item.name
			} in their collection log.`;
		}

		if (options.ltc) {
			let str = '';
			const results = await prisma.lootTrack.findMany();

			if (options.ltc.item) {
				str += `${['id', 'total_of_item', 'item_per_kc', 'per_hour'].join('\t')}\n`;
				const item = Items.getOrThrow(options.ltc.item);

				for (const res of results) {
					const loot = new Bank(res.loot as ItemBank);
					if (!loot.has(item.id)) continue;
					const qty = loot.amount(item.id);
					str += `${[
						res.id,
						qty,
						qty / res.total_kc,
						calcPerHour(qty, res.total_duration * Time.Minute)
					].join('\t')}\n`;
				}

				return {
					files: [{ buffer: Buffer.from(str), name: `${cleanString(item.name)}.txt` }]
				};
			}

			str += `${['id', 'cost_h', 'cost', 'loot_h', 'loot', 'per_hour_h', 'per_hour', 'ratio'].join('\t')}\n`;
			for (const res of results) {
				if (!res.total_duration || !res.total_kc) continue;
				if (Object.keys({ ...(res.cost as ItemBank), ...(res.loot as ItemBank) }).length === 0) continue;
				const cost = Bank.withSanitizedValues(res.cost as ItemBank);
				const loot = Bank.withSanitizedValues(res.loot as ItemBank);
				const marketValueCost = Math.round(cost.value());
				const marketValueLoot = Math.round(loot.value());
				const ratio = marketValueLoot / marketValueCost;

				if (!marketValueCost || !marketValueLoot || ratio === Number.POSITIVE_INFINITY) continue;

				str += `${[
					res.id,
					toKMB(marketValueCost),
					marketValueCost,
					toKMB(marketValueLoot),
					marketValueLoot,
					toKMB(calcPerHour(marketValueLoot, res.total_duration * Time.Minute)),
					calcPerHour(marketValueLoot, res.total_duration * Time.Minute),
					ratio
				].join('\t')}\n`;
			}

			return {
				files: [{ buffer: Buffer.from(str), name: 'output.txt' }]
			};
		}

		return 'Invalid command.';
	}
});
