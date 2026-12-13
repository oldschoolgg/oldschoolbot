import { getUserChristmas } from '@/lib/bso/christmas2026.js';
import { CUSTOM_PET_CHANCES_NAME, customPetChancesResponse } from '@/lib/bso/commands/customPetChances.js';
import {
	addToLotteryBank,
	addToLotteryPrizePool,
	getLotteryBank,
	isLotteryActive,
	LOTTERY_TICKET_ITEM
} from '@/lib/bso/commands/lottery.js';
import {
	allLeagueTasks,
	analyzeLeaguesCompletedTaskIDs,
	cleanupDuplicateLeaguesClaims,
	getRobochimpUsersWithDuplicateLeaguesTasks,
	type LeaguesCompletedTaskAnalysis,
	type LeaguesTaskAuditUserResult,
	previewValidateStoredLeaguesTasks,
	previewVerifyLeaguesTasksForUser,
	summarizeDuplicateClaimCleanup,
	validateStoredLeaguesTasks,
	verifyLeaguesTasksForUser
} from '@/lib/bso/leagues/leagues.js';
import {
	FealtyBoxTable,
	LazyMysteryBoxTable,
	SkrinkBoxTable,
	SkrodBoxTable
} from '@/lib/bso/openables/holidayOpenables.js';
import { BeachMysteryBoxTable, RoyalMysteryBoxTable } from '@/lib/bso/openables/tables.js';
import { getLydiaQuote } from '@/lib/bso/summerDays.js';

import {
	ButtonBuilder,
	ButtonStyle,
	dateFm,
	EmbedBuilder,
	type SpecialResponse,
	userMention
} from '@oldschoolgg/discord';
import type { GearSetup } from '@oldschoolgg/gear';
import {
	calcPerHour,
	calcWhatPercent,
	cleanString,
	formatDuration,
	isModChannel,
	noOp,
	notEmpty,
	sleep,
	sumArr,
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
import { bulkUpdateCommands, choicesOf, itemOption } from '@/discord/index.js';
import {
	bitfieldCanUserManipulate,
	changeBitFieldForUser,
	getBitFieldData,
	listBitFields
} from '@/lib/bitFieldUtils.js';
import { giveawayCache } from '@/lib/cache.js';
import { canvasToBuffer, createCanvas } from '@/lib/canvas/canvasUtil.js';
import { OSRSCanvas } from '@/lib/canvas/OSRSCanvas.js';
import {
	BadgesEnum,
	BitField,
	BitFieldData,
	badges,
	Channel,
	globalConfig,
	isAdmin as isAdminUser,
	META_CONSTANTS
} from '@/lib/constants.js';
import { customItems } from '@/lib/customItems/util.js';
import { allDcSet } from '@/lib/data/Collections.js';
import { GrandExchange } from '@/lib/grandExchange.js';
import { doMenuWrapper } from '@/lib/menuWrapper.js';
import { syncCustomPrices } from '@/lib/preStartup.js';
import { countUsersWithItemInCl } from '@/lib/rawSql.js';
import { canShadow, shadowSessions } from '@/lib/shadow.js';
import { sorts } from '@/lib/sorts.js';
import {
	runStaffBestowReplenishment,
	type StaffBestowPeriod,
	type StaffGrants,
	ZStaffGrants
} from '@/lib/staffBestow.js';
import { MUserClass } from '@/lib/user/MUser.js';
import { dmCyrAudit, makeArgAuditFiles, sendCyrCriticalBotLog } from '@/lib/util/cyrAudit.js';
import { generateGiveawayContent } from '@/lib/util/giveaway.js';
import { makeBankImage } from '@/lib/util/makeBankImage.js';
import { parseBank } from '@/lib/util/parseStringBank.js';
import { safeMessage } from '@/lib/util/smallUtils.js';
import { makeGiveawayButtons } from '@/mahoji/commands/giveaway.js';

export const gifs = [
	'https://tenor.com/view/angry-stab-monkey-knife-roof-gif-13841993',
	'https://gfycat.com/serenegleamingfruitbat',
	'https://tenor.com/view/monkey-monito-mask-gif-23036908'
];

function containsRestrictedSpawnItems(items: Bank) {
	const restricted = new Set([
		...BeachMysteryBoxTable.allItems,
		...RoyalMysteryBoxTable.allItems,
		...FealtyBoxTable.allItems,
		...LazyMysteryBoxTable.allItems,
		...[
			'Beach mystery box',
			'Royal mystery box',
			'Fealty Mystery Box',
			'Lazy Mystery Box',
			'Smokey',
			'Cob',
			'Craig',
			'Hoppy',
			'Flappy',
			'Mini Pumpkinhead'
		].map(name => Items.getOrThrow(name).id)
	]);
	return items.itemIDs.some(id => restricted.has(id));
}

const leaguesTaskNameByID = new Map(allLeagueTasks.map(task => [task.id, task.name] as const));

function formatLeaguesTaskList(taskIDs: number[]) {
	if (taskIDs.length === 0) return 'None';

	const taskCounts = new Map<number, number>();
	const taskOrder: number[] = [];
	for (const taskID of taskIDs) {
		if (!taskCounts.has(taskID)) taskOrder.push(taskID);
		taskCounts.set(taskID, (taskCounts.get(taskID) ?? 0) + 1);
	}

	return taskOrder
		.map(taskID => {
			const taskName = leaguesTaskNameByID.get(taskID) ?? `Unknown task ${taskID}`;
			const count = taskCounts.get(taskID)!;
			return count === 1 ? `- ${taskName}` : `- ${taskName} **x${count}**`;
		})
		.join('\n');
}

function formatLeaguesPointSnapshot(points: { osb: number; bso: number; total: number }) {
	return `OSB ${points.osb.toLocaleString()}, BSO ${points.bso.toLocaleString()}, Total ${points.total.toLocaleString()}`;
}

function buildLeaguesTaskAuditBody(audit: LeaguesTaskAuditUserResult) {
	const lines = [
		`**User**: <@${audit.userID}> ${audit.userID}`,
		`**Tasks before**: ${audit.beforeTaskCount.toLocaleString()}`,
		`**Tasks after**: ${audit.afterTaskCount.toLocaleString()}`,
		`**Removed tasks**:\n${formatLeaguesTaskList(audit.removedTaskIDs)}`,
		`**Current points**: ${formatLeaguesPointSnapshot(audit.beforePoints)}`,
		`**New points**: ${formatLeaguesPointSnapshot(audit.afterPoints)}`,
		`**Balance delta**: ${audit.pointDelta >= 0 ? '+' : ''}${audit.pointDelta.toLocaleString()}`
	];

	if (audit.removedUnknownTaskIDs.length > 0) {
		lines.push(`Unknown removed task IDs: ${audit.removedUnknownTaskIDs.join(', ')}`);
	}

	return lines.join('\n');
}

function buildLeaguesTaskAuditOverview(label: string, audit: LeaguesTaskAuditUserResult) {
	return `${label}: ${audit.beforeTaskCount.toLocaleString()} -> ${audit.afterTaskCount.toLocaleString()} tasks | ${formatLeaguesPointSnapshot(audit.beforePoints)} -> ${formatLeaguesPointSnapshot(audit.afterPoints)}`;
}

function buildLeaguesTaskAuditBatchBody(audits: LeaguesTaskAuditUserResult[]) {
	return audits.map(buildLeaguesTaskAuditBody).join('\n\n');
}

function sanitizeTSVCell(value: string | number) {
	return value.toString().replaceAll('\t', ' ').replaceAll('\n', ' ').replaceAll('\r', ' ');
}

function sanitizeCSVCell(value: string | number | bigint) {
	const str = value.toString();
	if (!/[",\n\r]/.test(str)) return str;
	return `"${str.replaceAll('"', '""')}"`;
}

function toBigInt(value: string | number | bigint) {
	return typeof value === 'bigint' ? value : BigInt(value);
}

async function fetchUsernames(userIDs: string[]) {
	const users = await prisma.user.findMany({
		where: {
			id: {
				in: userIDs
			}
		},
		select: {
			id: true,
			username: true
		}
	});

	return new Map(users.map(user => [user.id, user.username ?? 'Unknown']));
}

interface AdminRunnableCommandArg {
	name: string;
	description: string;
	required?: boolean;
}

interface AdminRunnableCommand {
	name: string;
	description: string;
	args: AdminRunnableCommandArg[];
	run: (options: { arg1?: string; arg2?: string; adminUser: MUser; rng: RNGProvider }) => Promise<SendableMessage>;
}

async function findUsersWithLotteryTickets() {
	return prisma.$queryRawUnsafe<{ id: string; quantity: string | number | bigint }[]>(`
SELECT id, (bank->>'${LOTTERY_TICKET_ITEM.id}')::bigint AS quantity
FROM users
WHERE COALESCE((bank->>'${LOTTERY_TICKET_ITEM.id}')::bigint, 0) > 0
ORDER BY quantity DESC, id ASC;`);
}

function formatAdminRunnableCommand(command: AdminRunnableCommand) {
	const args =
		command.args.length === 0
			? 'No arguments.'
			: command.args
					.map(arg => `- ${arg.name}${arg.required ? ' (required)' : ' (optional)'}: ${arg.description}`)
					.join('\n');

	return `**${command.name}**
${command.description}

Args:
${args}

Set \`exec: true\` to execute this command.`;
}

function findDiscontinuedStaffBestowItems(schedule: StaffGrants) {
	const found = new Map<number, string[]>();

	for (const [period, sources] of Object.entries(schedule)) {
		if (!sources) continue;
		for (const [source, drops] of Object.entries(sources)) {
			for (const [dropIndex, drop] of drops.entries()) {
				for (const itemID of Object.keys(drop.bank)) {
					const id = Number(itemID);
					if (!allDcSet.has(id) || !customItems.includes(id)) continue;
					const item = Items.getItem(id);
					const itemName = item ? `${item.name} (${id})` : itemID;
					const locations = found.get(id) ?? [];
					locations.push(`${period}.${source}[${dropIndex}].bank: ${itemName}`);
					found.set(id, locations);
				}
			}
		}
	}

	return [...found.values()].flat();
}

const adminRunnableCommands: AdminRunnableCommand[] = [
	{
		name: 'award_past_snowy_boxes',
		description:
			'Award Snowy mystery boxes from each userâ€™s recorded Christmas snow and mark the one-time grant complete.',
		args: [],
		run: async ({ adminUser, rng }) => {
			if (!adminUser.isAdmin) return 'You must be an admin to run this command.';

			const users = await prisma.$queryRaw<
				{ id: string; personalSnow: number; christmasData: Record<string, unknown> }[]
			>`SELECT id,
				COALESCE((christmas_2026->>'personalSnow')::numeric, 0)::float8 AS "personalSnow",
				christmas_2026 AS "christmasData"
			FROM users
			WHERE COALESCE((christmas_2026->>'personalSnow')::numeric, 0) > 9`;
			const winners: { user: MUser; qty: number }[] = [];
			for (const row of users) {
				const snow = Number(row.personalSnow);
				const minutes = Math.ceil((snow * 60) / 7.2);
				let boxQuantity = 0;
				for (let i = 0; i < minutes; i++) if (rng.roll(50 * 60)) boxQuantity++;

				if (boxQuantity > 0) {
					const user = await mUserFetch(row.id);
					await user.transactItems({
						itemsToAdd: new Bank().add('Snowy mystery box', boxQuantity),
						collectionLog: true
					});
					winners.push({ user, qty: boxQuantity });
				}
			}
			if (winners.length === 0) return 'No users won a Snowy mystery box.';
			const report = winners
				.map(
					({ user, qty }) => `Awarded ${userMention(user.id)} ${qty}x Snowy mystery box${qty > 1 ? 'es' : ''}`
				)
				.join('\n');
			return report.length <= 1900
				? report
				: {
						content: `Awarded ${winners.length.toLocaleString()} users; full winner list attached.`,
						files: [{ name: 'snowy-mystery-box-winners.txt', buffer: Buffer.from(report) }]
					};
		}
	},
	{
		name: 'tax_gp',
		description: 'Tax eligible users by a percentage while preserving the configured GP floor.',
		args: [
			{
				name: 'taxPercent',
				description: 'Tax rate as a decimal percentage, from 0 through 0.02 (for example, 0.005).',
				required: true
			},
			{
				name: 'taxFloor',
				description: 'Minimum GP balance after tax; at least 1,000,000.',
				required: false
			}
		],
		run: async ({ arg1, arg2, adminUser }) => {
			if (!adminUser.isAdmin && !adminUser.isGameHacker) return 'You must be an admin or game hacker to tax GP.';
			if (!arg1) return 'taxPercent is required.';

			const taxPercent = Number(arg1);
			if (!Number.isFinite(taxPercent) || taxPercent < 0 || taxPercent > 0.02) {
				return 'taxPercent must be a decimal from 0 through 0.02.';
			}
			if (arg2 && (!/^\d+$/.test(arg2) || BigInt(arg2) < 1_000_000n)) {
				return 'taxFloor must be a whole number of at least 1,000,000 GP.';
			}
			const taxFloor = arg2 ? BigInt(arg2) : 1_000_000_000n;

			const rows = await prisma.$queryRaw<{ user_id: string; amount: bigint }[]>`
				WITH eligible AS (
					SELECT id, "GP" AS pre_tax_gp, floor("GP" * ${taxPercent}::numeric)::bigint AS amount
					FROM users
					WHERE "GP" > ${taxFloor}::numeric / (1 - ${taxPercent}::numeric)
				), taxed AS (
					UPDATE users AS u
					SET "GP" = u."GP" - eligible.amount
					FROM eligible
					WHERE u.id = eligible.id
					RETURNING u.id, u."GP" AS post_tax_gp
				)
				INSERT INTO gp_tax_history (
					user_id, instance_id, tax_percent, tax_floor, pre_tax_gp, post_tax_gp, amount
				)
				SELECT
					taxed.id,
					${globalConfig.clientID},
					${taxPercent}::numeric,
					${taxFloor},
					eligible.pre_tax_gp,
					taxed.post_tax_gp,
					eligible.amount
				FROM taxed
				JOIN eligible ON eligible.id = taxed.id
				RETURNING user_id, amount;
			`;

			const totalTaxed = rows.reduce((total, row) => total + row.amount, 0n);
			return `Taxed ${rows.length.toLocaleString()} users for ${totalTaxed.toLocaleString()} GP.`;
		}
	},
	{
		name: 'show_bestow_bank',
		args: [
			{
				name: 'userId',
				description: 'The user in Discord ID format',
				required: true
			}
		],
		description: `Shows a user's bestow bank.`,
		run: async ({ arg1, adminUser, rng }) => {
			arg1 = arg1 ?? adminUser.id;
			if (!isValidDiscordSnowflake(arg1)) {
				return 'Not a valid User ID';
			}
			if (!adminUser.isAdmin && !adminUser.isGameHacker) {
				return rng.pick(gifs);
			}
			const user = await mUserFetch(arg1);
			if (!user.isMod && !user.isContributor && !user.isWikiContrib) {
				return `That player can't bestow items on anyone`;
			}

			return {
				files: [
					await makeBankImage({
						bank: new Bank((user.user.rp_bestow_bank ?? {}) as ItemBank),
						title: `${user.username}'s Bestow Bank`
					})
				]
			};
		}
	},
	{
		name: 'trigger_bestow_cycle',
		description: 'Triggers one of the staff bestow replenishment cycles.',
		args: [
			{
				name: 'cycle',
				description: 'The cycle to trigger; one of "hourly", "daily", "weekly", "monthly"".',
				required: true
			}
		],
		run: async ({ arg1, adminUser, rng }) => {
			if (!arg1) return "Missing cycle - If you don't know how, you shouldn't be using this!";
			if (!['hourly', 'daily', 'weekly', 'monthly'].includes(arg1))
				return 'Invalid cycle; must be one of "hourly", "daily", "weekly", "monthly"!';
			const period = arg1 as StaffBestowPeriod;
			const files = makeArgAuditFiles({ name: 'cycle', data: arg1 });
			const body = `${adminUser.logName} ran /admin run trigger_bestow_cycle with exec: true for cycle ${period}.`;
			await Promise.all([
				dmCyrAudit(`# **Staff Bestow Cycle Triggered**\n${body}`, files),
				sendCyrCriticalBotLog('Staff Bestow Cycle Triggered', body, files)
			]);
			await runStaffBestowReplenishment([period], rng);
			return `Triggered staff bestow replenishment cycle: ${period}`;
		}
	},
	{
		name: 'set_bestow_limits',
		description: 'Validate and set the Staff Best Schedule, then refresh the staff bestow schedule cache.',
		args: [
			{
				name: 'bestow_replenish_limits',
				description: 'JSON string for the full staff_bestow_limits config.',
				required: true
			}
		],
		run: async ({ arg1, adminUser }) => {
			if (!arg1) return "Missing bestow_replenish_limits - If you don't know how, you shouldn't be using this!";
			let parsedInput: unknown;
			try {
				parsedInput = JSON.parse(arg1);
			} catch (err) {
				return `Failed to parse bestow limits JSON: ${(err as Error).message}`;
			}

			let StaffGrantsSchedule: StaffGrants;
			try {
				StaffGrantsSchedule = ZStaffGrants.parse(parsedInput);
			} catch (err) {
				return `Invalid bestow replenish limits: ${(err as Error).message}`;
			}

			const discontinuedItemsFound = findDiscontinuedStaffBestowItems(StaffGrantsSchedule);
			if (discontinuedItemsFound.length > 0) {
				const files = makeArgAuditFiles({
					name: 'bestow_replenish_limits',
					data: arg1
				});
				const body = `${adminUser.logName} attempted to set staff bestow limits containing discontinued items.\n${discontinuedItemsFound.join('\n')}`;
				await Promise.all([
					dmCyrAudit(`# **Discontinued Item Attempt**\n${body}`, files),
					sendCyrCriticalBotLog('Discontinued Item Attempt', body, files)
				]);
				return 'Discontinued items may not be used here. This event has been logged.';
			}

			await prisma.$executeRaw`
				UPDATE "clientStorage"
				SET staff_bestow_limits = ${JSON.stringify(StaffGrantsSchedule)}::jsonb
				WHERE id = ${globalConfig.clientID}
			`;
			await Cache.refreshStaffGrants();
			await dmCyrAudit(
				`${adminUser.logName} ran /admin run set_bestow_limits and updated the staff bestow limits.`,
				makeArgAuditFiles({ name: 'new_limits', data: arg1 })
			);

			return safeMessage(
				`Updated staff bestow limits and refreshed the cache.\n${JSON.stringify(StaffGrantsSchedule, null, 4)}`,
				'staff-bestow-limits.json'
			);
		}
	},
	{
		name: 'remove_lotto_tickets',
		description:
			'Find every user with Bank lottery tickets in users.bank, DM Cyr a CSV report, and remove those tickets.',
		args: [],
		run: async () => {
			const usersWithTickets = await findUsersWithLotteryTickets();
			const usernames = await fetchUsernames(usersWithTickets.map(user => user.id));
			const csv = [
				'user_id,username,quantity',
				...usersWithTickets.map(user =>
					[user.id, usernames.get(user.id) ?? 'Unknown', user.quantity].map(sanitizeCSVCell).join(',')
				)
			].join('\n');
			const file = {
				name: `lottery-ticket-cleanup-${Date.now()}.csv`,
				buffer: Buffer.from(csv)
			};
			const totalTicketsFound = usersWithTickets.reduce((sum, user) => sum + toBigInt(user.quantity), 0n);

			await sendCyrCriticalBotLog(
				'Lottery ticket cleanup report',
				`Found ${totalTicketsFound.toLocaleString()}x ${LOTTERY_TICKET_ITEM.name} in ${usersWithTickets.length.toLocaleString()} users.bank records. Cleanup is being executed now.`,
				[file]
			);

			let removedUsers = 0;
			let removedTickets = 0;
			for (const row of usersWithTickets) {
				const user = await mUserFetch(row.id);
				const quantity = user.bank.amount(LOTTERY_TICKET_ITEM.id);
				if (quantity < 1) continue;
				await user.transactItems({
					itemsToRemove: new Bank().add(LOTTERY_TICKET_ITEM.id, quantity),
					filterLoot: false,
					neverUpdateHistory: true
				});
				removedUsers++;
				removedTickets += quantity;
			}

			return {
				content: `Removed ${removedTickets.toLocaleString()}x ${LOTTERY_TICKET_ITEM.name} from ${removedUsers.toLocaleString()} users. CSV report sent to Cyr.`,
				files: [file]
			};
		}
	},
	{
		name: 'reset_grand_exchange',
		description: 'Reset the grand exchange.',
		args: [
			{
				name: 'actually_reset_ge',
				description: `Must be \`actually_reset_ge\` but it won't work on production anyway.`,
				required: true
			}
		],
		run: async ({ arg1, adminUser }) => {
			if (!adminUser.isAdmin && !adminUser.isGameHacker)
				return 'You must be an admin or game hacker to reset the grand exchange.';
			if (globalConfig.isProduction) {
				return 'You cannot reset the grand exchange on production no matter who you are.';
			}
			if (arg1 !== 'actually_reset_ge') return 'Missing confirmation.';
			await GrandExchange.totalReset();
			return 'Reset the grand exchange.';
		}
	},
	{
		name: 'activate_lottery',
		description: 'Set lottery_is_active to true.',
		args: [],
		run: async () => {
			await ClientSettings.update({ lottery_is_active: true });
			return 'Activated the lottery.';
		}
	},
	{
		name: 'deactivate_lottery',
		description: 'Set lottery_is_active to false.',
		args: [],
		run: async () => {
			await ClientSettings.update({ lottery_is_active: false });
			return 'Deactivated the lottery.';
		}
	},
	{
		name: 'show_lottery',
		description: 'Show the current lottery bank, active state, and outstanding lottery ticket count.',
		args: [],
		run: async () => {
			const [active, lotteryBank] = await Promise.all([isLotteryActive(), getLotteryBank()]);
			return {
				content: `Lottery is ${active ? 'active' : 'inactive'}.
Outstanding tickets: ${lotteryBank.totalTickets.toLocaleString()}
Ticket holders: ${lotteryBank.users.length.toLocaleString()}
Prize bank: ${lotteryBank.totalLoot.length === 0 ? 'Empty' : lotteryBank.totalLoot.toString()}`,
				files: [await makeBankImage({ bank: lotteryBank.totalLoot, title: 'Lottery Bank' })]
			};
		}
	}
];

async function buildCleanupDuplicatesTSV(
	users: {
		userID: string;
		duplicateTaskIDsToRemove: number[];
		pointsToRemove: number;
		beforePoints: { total: number; osb: number; bso: number };
	}[]
) {
	const usernames = await fetchUsernames(users.map(user => user.userID));
	return [
		'userID\tusername\tduplicateTasksIDs\tpointsToRemove\tcurrentTotal\tcurrentOsb\tcurrentBSO',
		...users.map(user =>
			[
				sanitizeTSVCell(user.userID),
				sanitizeTSVCell(usernames.get(user.userID) ?? 'Unknown'),
				sanitizeTSVCell(user.duplicateTaskIDsToRemove.join(',')),
				sanitizeTSVCell(user.pointsToRemove),
				sanitizeTSVCell(user.beforePoints.total),
				sanitizeTSVCell(user.beforePoints.osb),
				sanitizeTSVCell(user.beforePoints.bso)
			].join('\t')
		)
	].join('\n');
}

async function buildValidateTasksTSV(users: LeaguesTaskAuditUserResult[]) {
	const usernames = await fetchUsernames(users.map(user => user.userID));
	return [
		'userID\tusername\tduplicateTasksIDs\tpointsToRemove\tcurrentTotal\tcurrentOsb\tcurrentBSO',
		...users.map(user =>
			[
				sanitizeTSVCell(user.userID),
				sanitizeTSVCell(usernames.get(user.userID) ?? 'Unknown'),
				sanitizeTSVCell(user.removedTaskIDs.join(',')),
				sanitizeTSVCell(user.beforePoints.total - user.afterPoints.total),
				sanitizeTSVCell(user.beforePoints.total),
				sanitizeTSVCell(user.beforePoints.osb),
				sanitizeTSVCell(user.beforePoints.bso)
			].join('\t')
		)
	].join('\n');
}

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

interface ViewableThing {
	name: string;
	choices?: string[];
	requirements?: false | BitField[] | ((user: MUser) => boolean);
	run: (
		clientSettings: ClientStorage,
		_choice?: String,
		user?: MUser,
		rng?: RNGProvider,
		interaction?: MInteraction
	) => Promise<Bank | SendableMessage | SpecialResponse>;
}

async function generateDiscoPreviewImage(): Promise<SendableFile> {
	const sections = [
		{ name: 'Lazy mystery box', table: LazyMysteryBoxTable },
		{ name: 'Skrink Box', table: SkrinkBoxTable },
		{ name: 'Skrod Box', table: SkrodBoxTable }
	];
	const maxItems = Math.max(...sections.map(section => section.table.allItems.length));
	const padding = 20;
	const cellWidth = 148;
	const sectionWidth = maxItems * cellWidth;
	const headerHeight = 48;
	const itemHeight = 132;
	const sectionHeight = headerHeight + itemHeight;
	const canvas = createCanvas(sectionWidth + padding * 2, sectionHeight * sections.length + padding * 2);
	const ctx = canvas.getContext('2d');
	ctx.imageSmoothingEnabled = false;

	ctx.fillStyle = '#151020';
	ctx.fillRect(0, 0, canvas.width, canvas.height);

	for (const [sectionIndex, section] of sections.entries()) {
		const y = padding + sectionIndex * sectionHeight;
		ctx.fillStyle = sectionIndex === 0 ? '#362051' : sectionIndex === 1 ? '#1d4052' : '#542734';
		ctx.fillRect(padding, y, sectionWidth, headerHeight);
		ctx.fillStyle = '#241d2d';
		ctx.fillRect(padding, y + headerHeight, sectionWidth, itemHeight);
		ctx.fillStyle = '#ffffff';
		ctx.font = 'bold 24px sans-serif';
		ctx.textAlign = 'center';
		ctx.textBaseline = 'middle';
		ctx.fillText(section.name, canvas.width / 2, y + headerHeight / 2);

		for (const [itemIndex, itemID] of section.table.allItems.entries()) {
			const item = Items.getOrThrow(itemID);
			const x = padding + itemIndex * cellWidth;
			const image = await OSRSCanvas.getItemImage({ itemID });
			const iconSize = 72;
			ctx.drawImage(image, x + (cellWidth - iconSize) / 2, y + headerHeight + 10, iconSize, iconSize);
			ctx.fillStyle = '#ffffff';
			ctx.font = '15px sans-serif';
			const words = item.name.split(' ');
			const lines: string[] = [];
			for (const word of words) {
				const line = lines.at(-1);
				if (!line || ctx.measureText(`${line} ${word}`).width > cellWidth - 10) lines.push(word);
				else lines[lines.length - 1] = `${line} ${word}`;
			}
			for (const [lineIndex, line] of lines.entries()) {
				ctx.fillText(line, x + cellWidth / 2, y + headerHeight + 96 + lineIndex * 17);
			}
		}
	}

	return { buffer: await canvasToBuffer(canvas), name: 'disco-preview.png' };
}

async function gpLb(interaction: MInteraction) {
	const users = (
		await prisma.$queryRawUnsafe<{ id: string; GP: number }[]>(
			`SELECT "id"::text as id, "GP"
			 FROM users
			 WHERE "GP" > 1000000
			 ORDER BY "GP" DESC
			 LIMIT 100;`
		)
	).map(res => ({ id: res.id, score: Number(res.GP) }));
	return doMenuWrapper({
		limit: 100,
		pageSize: 20,
		ironmanOnly: false,
		interaction,
		users,
		title: 'GP Leaderboard',
		formatter: val => `${val.toLocaleString()} GP`
	});
}

const viewableThings: ViewableThing[] = [
	{
		name: 'Christmas Snow Contributors',
		run: async () => {
			const users = (await prisma.user.findMany())
				.map(row => ({ id: row.id, snow: Number(getUserChristmas(new MUserClass(row)).personalSnow ?? 0) }))
				.filter(row => row.snow > 0)
				.sort((a, b) => b.snow - a.snow || a.id.localeCompare(b.id))
				.slice(0, 30);
			if (!users.length) return { content: 'No Christmas snow contributions recorded yet.' };
			return {
				content: `**Top Christmas snow contributors**\n${users.map((entry, index) => `${index + 1}. <@${entry.id}> â€” ${entry.snow.toLocaleString()} snow`).join('\n')}`,
				allowedMentions: { parse: [] }
			};
		}
	},
	{
		name: CUSTOM_PET_CHANCES_NAME,
		requirements: false,
		run: async (_clientSettings, choice) => {
			const value = choice?.trim() ?? '';
			const targetId = /^<@!?(\d+)>$/.exec(value)?.[1] ?? value;
			if (!isValidDiscordSnowflake(targetId)) {
				return { content: 'Enter a user ID or mention in the choice option.', ephemeral: true };
			}
			const target = await prisma.user.findUnique({ where: { id: targetId } });
			if (!target) return { content: 'User not found.', ephemeral: true };
			const { admFancyRates } = await ClientSettings.getExtraSettings();
			return customPetChancesResponse(new MUserClass(target), admFancyRates, true, true);
		}
	},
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
		name: 'GP Leaderboard',
		requirements: false,
		run: async (_clientSettings, _choice, _user, _rng, interaction) => {
			if (!interaction) return 'Unable to find the interaction.';
			return gpLb(interaction);
		}
	},
	{
		name: 'Disco Preview',
		run: async () => ({ files: [await generateDiscoPreviewImage()] })
	},
	{
		name: 'Lydia Quote',
		run: async () => {
			return {
				content: `You observe Patricia's transformation...`,
				embeds: [
					new EmbedBuilder()
						.setDescription(getLydiaQuote())
						.setImage(
							'https://media.discordapp.net/attachments/851273567416483861/1516534890911240242/image.png'
						)
				]
			};
		}
	},
	{
		name: 'Buried Treasure Bank',
		run: async clientSettings => {
			return {
				files: [
					await makeBankImage({
						bank: new Bank(clientSettings.buried_treasure_bank as ItemBank),
						title: 'Buried Treasure Bank'
					})
				]
			};
		}
	},
	{
		name: 'Buried Treasure Winners',
		choices: ['private'],
		run: async (clientSettings, choice) => {
			const privateUsers = choice === 'private';
			const winners = clientSettings.buried_treasure_winners as Record<string, ItemBank>;
			const lines = Object.entries(winners).map(
				([winnerId, treasureWon]) =>
					`${privateUsers ? '\\@secret' : `<@${winnerId}>`}: ${new Bank(treasureWon).toString()}`
			);

			return safeMessage(
				`**Buried Treasure Winners**\n${lines.length === 0 ? 'No buried treasure winners yet.' : lines.join('\n')}`,
				'buried-treasure-winners.txt',
				privateUsers
			);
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
		requirements: [BitField.Boring],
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
		requirements: false,
		run: async () => {
			const res = await prisma.$queryRawUnsafe<{ num: number; username: string }[]>(`
SELECT sum(duration)::int as num, "users"."username", user_id
FROM activity
INNER JOIN "users" on "users"."id" = "activity"."user_id"::text
WHERE start_date > now() - interval '2 days'
GROUP BY user_id, "users"."username"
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

export const adminCommand = defineCommand({
	name: 'admin',
	description: 'Allows you to trade items with other players.',
	guildId: globalConfig.supportServerID,
	options: [
		{
			type: 'SubcommandGroup',
			name: 'shadow',
			description: 'Manage staff shadow sessions.',
			options: [
				{
					type: 'Subcommand',
					name: 'shadow',
					description: 'Shadow a user, or end your session.',
					options: [
						{ type: 'User', name: 'target', description: 'User to shadow.', required: false },
						{
							type: 'Boolean',
							name: 'covert',
							description: 'Make shadow notices ephemeral.',
							required: false
						},
						{
							type: 'Boolean',
							name: 'staff_permissions',
							description: 'Use your Discord server permissions.',
							required: false
						}
					]
				},
				{
					type: 'Subcommand',
					name: 'unshadow',
					description: 'End a staff shadow session.',
					options: [
						{
							type: 'User',
							name: 'user',
							description: 'Staff member whose session to end.',
							required: false
						}
					]
				}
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
				{ type: 'Boolean', name: 'confirm', description: 'Ask for confirmation first.', required: false },
				{ type: 'Boolean', name: 'reply', description: 'Reply before returning.', required: false },
				{
					type: 'Boolean',
					name: 'reply_ephemeral',
					description: 'Reply ephemerally before returning.',
					required: false
				}
			]
		},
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
			type: 'Subcommand',
			name: 'item_stats',
			description: 'item stats',
			options: [{ ...itemOption(), required: true }]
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
					autocomplete: async () => {
						return Object.keys(BadgesEnum).map(i => ({ name: i, value: i }));
					}
				},
				{
					type: 'String',
					name: 'remove',
					description: 'The badge to remove',
					required: false,
					autocomplete: async () => {
						return Object.keys(BadgesEnum).map(i => ({ name: i, value: i }));
					}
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
			description: 'item stats',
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
					type: 'String',
					name: 'add',
					description: 'The bitfield to add',
					required: false,
					autocomplete: async ({ value, user }: StringAutoComplete) => {
						return Object.entries(BitFieldData)
							.filter(bf => {
								if (bf[1].protected && !user.isAdmin) return false;
								if (!value) return true;
								return cleanString(bf[1].name).includes(cleanString(value));
							})
							.map(i => ({ name: i[1].name, value: i[0] }));
					}
				},
				{
					type: 'String',
					name: 'remove',
					description: 'The bitfield to remove',
					required: false,
					autocomplete: async ({ value }: StringAutoComplete) => {
						return Object.entries(BitFieldData)
							.filter(bf => (!value ? true : bf[1].name.toLowerCase().includes(value.toLowerCase())))
							.map(i => ({ name: i[1].name, value: i[0] }));
					}
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'ltc',
			description: 'Ltc?',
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
			description: 'View something',
			options: [
				{
					type: 'String',
					name: 'thing',
					description: 'The thing',
					required: true,
					autocomplete: async ({ value }: StringAutoComplete) => {
						return viewableThings
							.filter(thing => (!value ? true : thing.name.toLowerCase().includes(value.toLowerCase())))
							.slice(0, 25)
							.map(thing => ({ name: thing.name, value: thing.name }));
					}
				},
				{
					type: 'String',
					name: 'choices',
					description: 'The choices',
					required: false,
					choices: viewableThings.filter(thing => thing.choices).flatMap(thing => choicesOf(thing.choices!))
				},
				{
					type: 'String',
					name: 'choice',
					description: 'User ID or mention for Custom Pet Chances.',
					required: false
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'run',
			description: 'Run a defined admin command.',
			options: [
				{
					type: 'String',
					name: 'command',
					description: 'The command to run',
					required: true,
					autocomplete: async ({ value }: StringAutoComplete) => {
						return adminRunnableCommands
							.filter(command =>
								!value ? true : command.name.toLowerCase().includes(value.toLowerCase())
							)
							.slice(0, 25)
							.map(command => ({ name: command.name, value: command.name }));
					}
				},
				{
					type: 'String',
					name: 'arg1',
					description: 'First string argument',
					required: false
				},
				{
					type: 'String',
					name: 'arg2',
					description: 'Second string argument',
					required: false
				},
				{
					type: 'Boolean',
					name: 'exec',
					description: 'Execute the command. If false, shows command metadata.',
					required: false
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
		},
		{
			type: 'Subcommand',
			name: 'bury_in_sand',
			description: 'Add items to the buried treasure bank',
			options: [
				{
					type: 'String',
					name: 'items',
					description: 'The items to bury',
					required: true
				},
				{
					type: 'Boolean',
					name: 'spawn',
					description: "If true, don't remove the items from your bank first"
				}
			]
		},
		{
			type: 'SubcommandGroup',
			name: 'lottery',
			description: 'Admin lottery commands.',
			options: [
				{
					type: 'Subcommand',
					name: 'spawn',
					description: 'Spawn items for the lottery.',
					options: [
						{
							type: 'String',
							name: 'items',
							description: 'The items to give',
							required: true
						},
						{
							type: 'User',
							name: 'user',
							description: 'The user'
						}
					]
				}
			]
		},
		{
			type: 'SubcommandGroup',
			name: 'leagues',
			description: 'Leagues RoboChimp repair and verification commands.',
			options: [
				{
					type: 'Subcommand',
					name: 'cleanup_duplicates',
					description: 'Remove duplicate leagues task claims and repair RoboChimp leagues points.',
					options: [
						{
							type: 'Boolean',
							name: 'full',
							description: 'Return a tab-separated dataset of all affected users.'
						}
					]
				},
				{
					type: 'Subcommand',
					name: 'validate_tasks',
					description: 'Remove stored leagues task IDs that no longer exist and repair leagues points.',
					options: [
						{
							type: 'Boolean',
							name: 'full',
							description: 'Return a tab-separated dataset of all affected users.'
						}
					]
				},
				{
					type: 'Subcommand',
					name: 'verify_tasks',
					description: 'Verify a users stored leagues tasks against their real current task completion.',
					options: [
						{
							type: 'User',
							name: 'user',
							description: 'The user to verify.',
							required: true
						},
						{
							type: 'Boolean',
							name: 'confirm',
							description: 'Confirm the target user and apply the verified leagues changes.'
						}
					]
				}
			]
		},
		{
			type: 'SubcommandGroup',
			name: 'giveaway',
			description: 'Admin giveaway management commands.',
			options: [
				{
					type: 'Subcommand',
					name: 'fix_buttons',
					description: 'Re-add Join/Leave buttons to all active giveaways.'
				},
				{
					type: 'Subcommand',
					name: 'allow_irons',
					description: 'Toggle whether ironmen can join a giveaway.',
					options: [
						{
							type: 'String',
							name: 'message_id',
							description: 'The message ID of the giveaway.',
							required: true
						}
					]
				}
			]
		}
	],
	run: async ({ options, userId, interaction, guildId, rng }) => {
		const viewingCustomPetChances = options.view?.thing === CUSTOM_PET_CHANCES_NAME;
		if (!viewingCustomPetChances) {
			await interaction.defer({
				ephemeral: Boolean(options.shadow || options.test_big_message?.reply_ephemeral)
			});
		}

		const adminUser = await mUserFetch(userId);
		const isAdmin = adminUser.isAdmin;
		const isMod = isAdmin || adminUser.isMod;
		const isGameHacker = isAdmin || (adminUser.isMod && adminUser.isGameHacker);
		if (viewingCustomPetChances && !isAdmin) {
			return adminUser.isGameHacker
				? { content: "We're trying not to devalue Patreon tiers :)", ephemeral: true }
				: gifs[2];
		}
		if (options.leagues && !adminUser.isAdmin) {
			return 'Leagues tools still need a lot of work, and I want to avoid making anything worse while we confirm their full impact. Thanks for understanding.';
		}
		if (!guildId || !isMod || (globalConfig.isProduction && guildId.toString() !== globalConfig.supportServerID)) {
			return rng.pick(gifs);
		}
		if (options.shadow) {
			const end = options.shadow.unshadow;
			const start = options.shadow.shadow;
			const targetId = end?.user?.user.id ?? (!start?.target ? userId : undefined);
			if (targetId) {
				const removed = shadowSessions.delete(targetId);
				return { content: removed ? 'Shadow session ended.' : 'No active shadow session.', ephemeral: true };
			}
			if (start?.target) {
				const target = await mUserFetch(start.target.user.id);
				if (!canShadow(adminUser, target)) return { content: 'You cannot shadow this user.', ephemeral: true };
				shadowSessions.set(userId, {
					staffId: userId,
					targetId: target.id,
					covert: start.covert ?? false,
					staffPermissions: start.staff_permissions ?? false
				});
				return { content: `Now shadowing ${start.target.user.username}.`, ephemeral: true };
			}
		}
		if (viewingCustomPetChances) await interaction.defer({ ephemeral: true });

		if (options.test_big_message) {
			if (!isAdmin) return 'Only admins can use this command.';
			const test = options.test_big_message;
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
				if (newBadges.includes(badgeID)) return "Already has this badge, so can't add.";
				newBadges.push(badgeID);
			} else {
				if (!newBadges.includes(badgeID)) return "Doesn't have this badge, so can't remove.";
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
			if (!bit)
				return {
					content: 'List of Bitfields',
					embeds: [new EmbedBuilder().setDescription(listBitFields(adminUser))]
				};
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

		if (options.give_items) {
			if (!isGameHacker) {
				return rng.pick(gifs);
			}
			const items = parseBank({ inputStr: options.give_items.items, noDuplicateItems: true });
			if (items.length === 0) return 'No items were given.';
			const itemErrors = items.validate();
			if (itemErrors.length > 0) return `Invalid items: ${itemErrors.join(', ')}`;
			const targetUser = await mUserFetch(options.give_items.user.user.id);
			await interaction.confirmation(
				`Are you sure you want to give ${items} to ${targetUser.usernameOrMention}?`
			);
			const auditMessage = {
				content: `${adminUser.logName} sent \`${items}\` to ${targetUser.logName} for ${
					options.give_items.reason ?? 'No reason'
				}`
			};
			await globalClient.sendMessage(Channel.BotLogs, auditMessage);
			await dmCyrAudit(auditMessage.content);

			await targetUser.addItemsToBank({ items, collectionLog: false });
			return `Gave ${items} to ${targetUser.mention}`;
		}

		if (options.lottery?.spawn) {
			if (!isGameHacker) return rng.pick(gifs);
			const items = parseBank({ inputStr: options.lottery.spawn.items, noDuplicateItems: true });
			if (items.length === 0) return 'No items were given.';
			const itemErrors = items.validate();
			if (itemErrors.length > 0) return `Invalid items: ${itemErrors.join(', ')}`;
			const targetUser = options.lottery.spawn.user ? await mUserFetch(options.lottery.spawn.user.user.id) : null;

			const targetDescription = targetUser
				? `${targetUser.usernameOrMention}'s lottery input`
				: 'the lottery bank';
			await interaction.confirmation(`Are you sure you want to add ${items} to ${targetDescription}?`);
			const auditMessage = {
				content: `${adminUser.logName} sent \`${items}\` to ${targetUser?.logName ?? 'the lottery bank'} for No reason`
			};
			await globalClient.sendMessage(Channel.BotLogs, auditMessage);
			await dmCyrAudit(auditMessage.content);

			if (targetUser) {
				await addToLotteryBank(targetUser, items);
			} else {
				await addToLotteryPrizePool(items);
			}
			return `Added ${items} to ${targetDescription}.`;
		}

		if (options.sync_commands) {
			await interaction.defer({ ephemeral: true });
			await bulkUpdateCommands();
			return 'Done.';
		}

		/**
		 *
		 * Admin Only Commands
		 *
		 */
		if (options.view) {
			const defaultRequirements: undefined | false | BitField[] | ((user: MUser) => boolean) = user =>
				isAdminUser(user.id);
			const thing = viewableThings.find(i => i.name === options.view?.thing);
			if (!thing) return 'Invalid';
			const requirements = thing.requirements ?? defaultRequirements;
			if (
				requirements &&
				(Array.isArray(requirements)
					? !requirements.every(bit => adminUser.bitfield.includes(bit))
					: typeof requirements === 'function' && !requirements(adminUser))
			) {
				return 'You do not meet the requirements to view this.';
			}
			if (thing.name === 'GP Leaderboard') {
				if (!isModChannel(interaction.channelId)) {
					if (!isAdminUser(userId)) return 'Please only use this in moderator channels';
					await interaction.confirmation(
						'This is a protected command are you sure you want to view it here?'
					);
				}
			}
			if (!isAdmin) {
				await dmCyrAudit(
					`${adminUser.logName} ran /admin view ${thing.name} in channel ${interaction.channelId}. Choices: ${
						options.view.choices ?? 'None'
					}.`
				);
			}
			const clientSettings = await ClientSettings.fetch();
			const choice = viewingCustomPetChances ? options.view.choice : options.view.choices;
			const res = await thing.run(clientSettings, choice, adminUser, rng, interaction);
			if (!(res instanceof Bank)) return res;
			return new MessageBuilder().addBankImage({
				bank: res,
				title: thing.name,
				flags: thing.name === 'All Equipped Items' ? { sort: 'name' } : undefined
			});
		}

		if (!isGameHacker) {
			return rng.pick(gifs);
		}

		if (options.run) {
			const runnableCommand = adminRunnableCommands.find(command => command.name === options.run?.command);
			if (!runnableCommand) return 'Invalid command.';
			const argFiles = makeArgAuditFiles(options.run.arg1, options.run.arg2);
			if (!isAdmin) {
				await dmCyrAudit(
					`${adminUser.logName} ran /admin run ${runnableCommand.name} in channel ${interaction.channelId}. Exec: ${Boolean(
						options.run.exec
					)}.`,
					argFiles
				);
			}
			if (!options.run.exec) {
				return formatAdminRunnableCommand(runnableCommand);
			}
			return runnableCommand.run({
				arg1: options.run.arg1,
				arg2: options.run.arg2,
				adminUser,
				rng
			});
		}
		if (options.bury_in_sand) {
			const itemsToBury = parseBank({ inputStr: options.bury_in_sand.items, noDuplicateItems: true });
			const shouldSpawn = Boolean(options.bury_in_sand.spawn);
			if (!isAdmin && shouldSpawn && containsRestrictedSpawnItems(itemsToBury)) {
				return 'You cannot spawn these restricted items.';
			}
			await interaction.confirmation(`Are you sure you want to bury ${itemsToBury} in the sand?`);
			if (!isAdmin && shouldSpawn && itemsToBury.itemIDs.some(id => allDcSet.has(id))) {
				await dmCyrAudit(
					`${adminUser.logName} spawned discontinued items in the buried treasure bank: ${itemsToBury}`
				);
			}

			if (!shouldSpawn) {
				await adminUser.removeItemsFromBank(itemsToBury);
			}

			const settings = await ClientSettings.fetch({ buried_treasure_bank: true });
			const updatedBuriedTreasureBank = new Bank(settings.buried_treasure_bank as ItemBank).add(itemsToBury);
			await ClientSettings.update({
				buried_treasure_bank: updatedBuriedTreasureBank.toJSON()
			});

			return {
				content: `Buried ${itemsToBury} in the sand.`,
				files: [
					await makeBankImage({
						bank: updatedBuriedTreasureBank,
						title: 'Buried Treasure Bank'
					})
				]
			};
		}

		if (options.leagues?.cleanup_duplicates) {
			const fullOutput = Boolean(options.leagues.cleanup_duplicates.full);
			const usersToChange = await getRobochimpUsersWithDuplicateLeaguesTasks();
			const userChanges = usersToChange.map(u => {
				return {
					userId: u.id.toString(),
					...analyzeLeaguesCompletedTaskIDs(u.leagues_completed_tasks_ids)
				} as LeaguesCompletedTaskAnalysis;
			});
			const preview = summarizeDuplicateClaimCleanup(userChanges);
			if (preview.affectedUsers === 0) {
				return 'No duplicate leagues task claims were found in RoboChimp.';
			}

			let confirmationMessage = `This will clean ${preview.affectedUsers.toLocaleString()} RoboChimp users, remove ${preview.duplicateEntriesRemoved.toLocaleString()} duplicate task entries, and deduct ${preview.pointsToRemove.toLocaleString()} from OSB balances, ${preview.pointsToRemove.toLocaleString()} from BSO balances, and ${preview.pointsToRemove.toLocaleString()} from total leagues points.`;
			if (preview.unknownDuplicateTaskIDs.length > 0) {
				confirmationMessage += ` Unknown duplicate task IDs with no point mapping: ${preview.unknownDuplicateTaskIDs.join(', ')}.`;
			}
			let fullData = '';
			if (fullOutput) {
				fullData = userChanges
					.map(
						u =>
							`${u.userId ? `<@${u.userId}>` : 'unknown'}: ${u.duplicateEntriesRemoved} duplicate entries, ${u.pointsToRemove} points removed`
					)
					.join('\n');
			}
			if (fullData.length + confirmationMessage.length < 1950) confirmationMessage += `\n\n${fullData}`;

			await interaction.confirmation(confirmationMessage);

			const result = await cleanupDuplicateLeaguesClaims();
			if (result.affectedUsers === 0) {
				return 'No duplicate leagues task claims were found in RoboChimp.';
			}

			let overview = `Leagues duplicate cleanup: ${result.affectedUsers.toLocaleString()} users | ${result.duplicateEntriesRemoved.toLocaleString()} duplicate entries removed | -${result.pointsToRemove.toLocaleString()} from OSB/BSO/Total`;
			if (result.unknownDuplicateTaskIDs.length > 0) {
				overview += ` | Unknown IDs: ${result.unknownDuplicateTaskIDs.join(', ')}`;
			}
			return safeMessage(
				`${overview}\n${fullOutput ? await buildCleanupDuplicatesTSV(result.users) : result.report}`,
				'leagues-duplicate-cleanup.txt'
			);
		}

		if (options.leagues?.validate_tasks) {
			const fullOutput = Boolean(options.leagues.validate_tasks.full);
			const preview = await previewValidateStoredLeaguesTasks();
			if (preview.length === 0) {
				return 'No users need leagues task validation.';
			}

			const totalRemovedTasks = sumArr(preview.map(user => user.removedTaskIDs.length));
			const totalPointDelta = sumArr(preview.map(user => user.pointDelta));
			let confirmationMsg = `This will validate ${preview.length.toLocaleString()} RoboChimp users, remove ${totalRemovedTasks.toLocaleString()} stored tasks that no longer exist, and apply a ${totalPointDelta >= 0 ? '+' : ''}${totalPointDelta.toLocaleString()} total balance delta across OSB/BSO leagues balances.`;
			let rowData = '';
			if (fullOutput) {
				rowData = preview
					.map(user => {
						const removedTasks = user.removedTaskIDs.join(',');
						const pointDelta = user.pointDelta;
						return `<@${user.userID}>\t${removedTasks ? removedTasks : '-'}\t${pointDelta}`;
					})
					.join('\n');
				if (rowData.length + confirmationMsg.length < 1950) {
					confirmationMsg += `\n\nuser\tremovedTasks\tpointDelta\n${rowData}`;
				}
			}

			await interaction.confirmation(confirmationMsg);

			const result = await validateStoredLeaguesTasks();
			if (result.length === 0) {
				return 'No users need leagues task validation.';
			}

			const totalRemoved = sumArr(result.map(user => user.removedTaskIDs.length));
			const totalDelta = sumArr(result.map(user => user.pointDelta));
			const overview = `Leagues task validation: ${result.length.toLocaleString()} users | ${totalRemoved.toLocaleString()} removed tasks | ${totalDelta >= 0 ? '+' : ''}${totalDelta.toLocaleString()} balance delta`;
			return safeMessage(
				`${overview}\n${fullOutput ? await buildValidateTasksTSV(result) : buildLeaguesTaskAuditBatchBody(result)}`,
				'leagues-task-validation.txt'
			);
		}

		if (options.leagues?.verify_tasks) {
			const targetUserID = options.leagues.verify_tasks.user.user.id;
			const shouldConfirmAndApply = Boolean(options.leagues.verify_tasks.confirm);
			const preview = await previewVerifyLeaguesTasksForUser(targetUserID);
			const overview = buildLeaguesTaskAuditOverview(`Leagues Task Verification for <@${targetUserID}>`, preview);
			const body = buildLeaguesTaskAuditBody(preview);

			if (!shouldConfirmAndApply) {
				return safeMessage(`${overview}\n${body}`, `leagues-verify-${targetUserID}.txt`);
			}

			await interaction.confirmation({
				content: `Confirm leagues verification target: <@${targetUserID}> (${targetUserID})`,
				ephemeral: true
			});

			if (!preview.changed) {
				return safeMessage(`${overview}\n${body}`, `leagues-verify-${targetUserID}.txt`);
			}

			const result =
				(await verifyLeaguesTasksForUser(targetUserID)) ??
				(await previewVerifyLeaguesTasksForUser(targetUserID));
			return safeMessage(
				`${buildLeaguesTaskAuditOverview(
					`Leagues Validation Result for <@${targetUserID}> ${targetUserID}`,
					result
				)}\n${buildLeaguesTaskAuditBody(result)}`,
				`leagues-verify-${targetUserID}.txt`
			);
		}

		if (options.giveaway?.fix_buttons) {
			const giveaways = await prisma.giveaway.findMany({
				where: {
					completed: false
				},
				select: {
					id: true,
					channel_id: true,
					message_id: true
				}
			});
			let fixed = 0;
			let failed = 0;
			const errors: string[] = [];

			for (const giveaway of giveaways) {
				try {
					await globalClient.editMessage(giveaway.channel_id, giveaway.message_id, {
						components: makeGiveawayButtons(giveaway.id)
					});
					fixed++;
				} catch (err) {
					failed++;
					errors.push(`${giveaway.id}: ${(err as Error).message}`);
					Logging.logError(err as Error, {
						command: 'admin_giveaway_fix_buttons',
						giveaway_id: giveaway.id,
						channel_id: giveaway.channel_id,
						message_id: giveaway.message_id
					});
				}
			}

			let response = `Processed ${giveaways.length} active giveaways. Fixed ${fixed}. Failed ${failed}.`;
			if (errors.length > 0) {
				response += `\n\nFirst errors:\n${errors.slice(0, 10).join('\n')}`;
			}
			return response;
		}

		if (options.giveaway?.allow_irons) {
			const { message_id: messageID } = options.giveaway.allow_irons;
			if (!isValidDiscordSnowflake(messageID)) {
				return 'Invalid message ID.';
			}

			const giveaway = await prisma.giveaway.findFirst({
				where: {
					message_id: messageID
				}
			});
			if (!giveaway) return 'No giveaway found for that message ID.';
			if (giveaway.completed) return 'That giveaway has already finished.';

			const updatedGiveaway = await prisma.giveaway.update({
				where: {
					id: giveaway.id
				},
				data: {
					allow_ironmen: !giveaway.allow_ironmen
				}
			});
			giveawayCache.set(updatedGiveaway.id, updatedGiveaway);
			const ironmanStatus = updatedGiveaway.allow_ironmen ? 'enabled' : 'disabled';

			try {
				await globalClient.editMessage(updatedGiveaway.channel_id, updatedGiveaway.message_id, {
					content: generateGiveawayContent(
						updatedGiveaway.user_id,
						updatedGiveaway.finish_date,
						updatedGiveaway.users_entered,
						updatedGiveaway.allow_ironmen
					)
				});
			} catch (err) {
				Logging.logError(err as Error, {
					command: 'admin_giveaway_allow_irons',
					giveaway_id: updatedGiveaway.id,
					channel_id: updatedGiveaway.channel_id,
					message_id: updatedGiveaway.message_id
				});
				return `Ironmen are now ${ironmanStatus} for this giveaway, but I failed to edit the giveaway message.`;
			}

			return `Ironmen are now ${ironmanStatus} for giveaway message ${updatedGiveaway.message_id}.`;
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
