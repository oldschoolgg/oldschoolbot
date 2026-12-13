import { syncSlayerMaskLeaderboardCache } from '@/lib/bso/skills/slayer/slayerMaskLeaderboard.js';
import { MTame } from '@/lib/bso/structures/MTame.js';
import { runTameTask } from '@/lib/bso/tames/tameTasks.js';

import { setTimeout as sleep } from 'node:timers/promises';
import { ButtonBuilder, ButtonStyle } from '@oldschoolgg/discord';
import { stringMatches, Time } from '@oldschoolgg/toolkit';
import { TimerManager } from '@sapphire/timer-manager';
import { MathRNG } from 'node-rng';

import { Prisma, type User } from '@/prisma/main.js';
import { resolveBotSendableMessage } from '@/discord/utils.js';
import { analyticsTick } from '@/lib/analytics.js';
import { BitField, Channel, globalConfig } from '@/lib/constants.js';
import { GrandExchange } from '@/lib/grandExchange.js';
import { cacheGEPrices } from '@/lib/marketPrices.js';
import { collectMetrics } from '@/lib/metrics.js';
import { runCommand } from '@/lib/settings/settings.js';
import { Farming } from '@/lib/skilling/skills/farming/index.js';
import type { FarmingPatchName, FarmingPatchSettingsKey } from '@/lib/skilling/skills/farming/utils/farmingHelpers.js';
import type { IPatchData } from '@/lib/skilling/skills/farming/utils/types.js';
import { runStaffBestowReplenishment, type StaffBestowPeriod } from '@/lib/staffBestow.js';
import { handleGiveawayCompletion } from '@/lib/util/giveaway.js';

/**
 * Tickers should be idempotent and be able to run at any time.
 */
export const tickers: {
	name: string;
	startupWait?: number;
	interval: number;
	timer: NodeJS.Timeout | null;
	productionOnly?: true;
	cb: () => Promise<number | void>;
}[] = [
	{
		name: 'giveaways',
		startupWait: Time.Second * 30,
		interval: Time.Second * 10,
		timer: null,
		cb: async () => {
			const result = await prisma.giveaway.findMany({
				where: {
					completed: false,
					finish_date: {
						lt: new Date()
					}
				}
			});
			if (result.length === 0) return;

			await Promise.all(result.map(t => handleGiveawayCompletion(t)));
		}
	},
	{
		name: 'metrics',
		timer: null,
		interval: Time.Second * 5,
		cb: async () => {
			const data = {
				timestamp: Math.floor(Date.now() / 1000),
				...collectMetrics()
			};
			if (Number.isNaN(data.eventLoopDelayMean)) {
				data.eventLoopDelayMean = 0;
			}
			await prisma.metric.create({
				data,
				select: {
					timestamp: true
				}
			});
		}
	},
	{
		name: 'shutdown',
		timer: null,
		startupWait: Time.Minute,
		interval: Time.Minute,
		cb: async () => {
			const settings = await ClientSettings.fetch({ shutdown: true });
			if (!settings.shutdown) return;
			await ClientSettings.update({ shutdown: false });

			const adminUser = await mUserFetch(globalConfig.adminUserIDs[1]);
			const interaction = {
				user: adminUser,
				userId: adminUser.id,
				channelId: Channel.BotLogs,
				guildId: globalConfig.supportServerID,
				member: null,
				rawInteraction: {},
				defer: async () => {},
				confirmation: async () => {},
				reply: async (message: BaseSendableMessage | string) => {
					const { content } = await resolveBotSendableMessage(message);
					Logging.logDebug(`Shutdown message: ${content}`);
					void globalClient.sendMessage(Channel.BotLogs, content ?? 'Shutting down...');
				}
			} as unknown as OSInteraction;

			await runCommand({
				commandName: 'admin',
				args: { shut_down: {} },
				interaction,
				user: adminUser,
				continueDeltaMillis: null,
				ignoreUserIsBusy: true
			});
		}
	},
	{
		name: 'minion_activities',
		startupWait: globalConfig.isProduction ? Time.Second * 10 : 4,
		timer: null,
		interval: globalConfig.isProduction ? Time.Second * 5 : 500,
		cb: async () => {
			await ActivityManager.processPendingActivities();
		}
	},
	{
		name: 'staff_bestow_replenishment',
		startupWait: Time.Minute,
		timer: null,
		interval: Time.Hour,
		cb: async () => {
			const schedule = await Cache.getStaffGrantsSchedule();
			const rng = MathRNG;
			const periods: StaffBestowPeriod[] = [];
			if (schedule.monthly && rng.roll(24 * 30)) periods.push('monthly');
			if (schedule.weekly && rng.roll(24 * 7)) periods.push('weekly');
			if (schedule.daily && rng.roll(24)) periods.push('daily');
			if (schedule.hourly) periods.push('hourly');
			await runStaffBestowReplenishment(periods, rng);
		}
	},
	{
		name: 'farming_reminder_ticker',
		startupWait: Time.Minute,
		interval: Time.Minute * 3.5,
		timer: null,
		cb: async () => {
			const totalStart = process.hrtime.bigint();
			const basePlantTime = 1_626_556_507_451;
			const now = Date.now();
			const usersOldBitFieldStart = process.hrtime.bigint();
			const oldPatreonUsers = await prisma.user.findMany({
				where: {
					AND: [
						{
							bitfield: {
								hasSome: [
									BitField.PatronTier3,
									BitField.PatronTier4,
									BitField.PatronTier5,
									BitField.PatronTier6
								]
							}
						},
						{ NOT: { bitfield: { has: BitField.DisabledFarmingReminders } } }
					]
				},
				select: { id: true }
			});
			const usersOldBitFieldNs = process.hrtime.bigint() - usersOldBitFieldStart;
			const magnaTierBits = [10, 11, 12, 13] as const;
			const cyrTierBits = [19, 20, 21, 22, 23] as const;
			const tierByBit = new Map<number, number>([
				[10, 4],
				[11, 5],
				[12, 6],
				[13, 7],
				[19, 4],
				[20, 5],
				[21, 6],
				[22, 7],
				[23, 7]
			]);
			const usersRobochimpStart = process.hrtime.bigint();
			const robochimpUsers = await roboChimpClient.user.findMany({
				where: {
					OR: [
						{ bits: { hasSome: [...magnaTierBits, ...cyrTierBits] } },
						{
							premium_balance_tier: { gte: 4 },
							premium_balance_expiry_date: { gt: BigInt(now) }
						}
					]
				},
				select: {
					id: true,
					bits: true,
					premium_balance_tier: true,
					premium_balance_is_cyr: true,
					premium_balance_expiry_date: true
				}
			});
			const usersRobochimpNs = process.hrtime.bigint() - usersRobochimpStart;
			const eligiblesStart = process.hrtime.bigint();
			const eligibleUsers = [
				...robochimpUsers.map(user => {
					const hasActivePremium =
						user.premium_balance_expiry_date !== null &&
						Number(user.premium_balance_expiry_date) > now &&
						user.premium_balance_tier !== null;
					const premiumTier = hasActivePremium ? user.premium_balance_tier! : 0;
					return {
						id: user.id.toString(),
						perkTier: Math.max(premiumTier, ...user.bits.map(bit => tierByBit.get(bit) ?? 0)),
						isCyr:
							user.bits.some(bit => cyrTierBits.includes(bit as (typeof cyrTierBits)[number])) ||
							(hasActivePremium && user.premium_balance_is_cyr === true)
					};
				}),
				...oldPatreonUsers.map(user => ({ id: user.id, perkTier: 3, isCyr: false }))
			].filter((user, index, users) => users.findIndex(other => other.id === user.id) === index);
			const eligiblesNs = process.hrtime.bigint() - eligiblesStart;
			const keys = [
				'farmingPatches.herb',
				'farmingPatches.fruit tree',
				'farmingPatches.tree',
				'farmingPatches.allotment',
				'farmingPatches.hops',
				'farmingPatches.cactus',
				'farmingPatches.bush',
				'farmingPatches.spirit',
				'farmingPatches.hardwood',
				'farmingPatches.seaweed',
				'farmingPatches.vine',
				'farmingPatches.calquat',
				'farmingPatches.redwood',
				'farmingPatches.crystal',
				'farmingPatches.celastrus',
				'farmingPatches.hespori',
				'farmingPatches.flower',
				'farmingPatches.mushroom',
				'farmingPatches.belladonna'
			];
			const tempTableStart = process.hrtime.bigint();
			const users = await prisma.$transaction(async tx => {
				if (eligibleUsers.length === 0) return [];
				await tx.$executeRaw`
					CREATE TEMPORARY TABLE farming_reminder_entitlements (
						id varchar(19) PRIMARY KEY,
						perk_tier integer NOT NULL,
						is_cyr boolean NOT NULL
					) ON COMMIT DROP
				`;

				await tx.$executeRaw`
					INSERT INTO farming_reminder_entitlements (id, perk_tier, is_cyr)
					VALUES ${Prisma.join(
						eligibleUsers.map(user => Prisma.sql`(${user.id}, ${user.perkTier}, ${user.isCyr})`)
					)}
				`;

				return tx.$queryRaw<Pick<User, 'id' | FarmingPatchSettingsKey>[]>`
					SELECT u.id, ${Prisma.raw(
						keys
							.map(
								key =>
									`u."${key}" AS "${key.replace('farmingPatches.', 'farmingPatches_').replace(' ', '_')}"`
							)
							.join(', ')
					)}
					FROM users u
					INNER JOIN farming_reminder_entitlements entitlement ON entitlement.id = u.id
					WHERE last_command_date > now() - INTERVAL '5 days'
					AND EXISTS (
						SELECT 1
						FROM farmed_crop fc
						WHERE fc.user_id = u.id
						AND fc.date_planted > now() - INTERVAL '5 days'
					)
					AND NOT (bitfield @> ARRAY[
						37 -- DisabledFarmingReminders
					]::int[])
					AND (
						${Prisma.raw(
							keys
								.map(_key => `("${_key}" IS NOT NULL AND NOT "${_key}"::jsonb ? 'wasReminded')`)
								.join(' OR ')
						)}
					)
				`;
			});
			const tempTableNs = process.hrtime.bigint() - tempTableStart;
			const loopStart = process.hrtime.bigint();
			const reminders: { userId: string; content: string; components: ButtonBuilder[] }[] = [];
			const updates: Prisma.PrismaPromise<Prisma.BatchPayload>[] = [];
			for (const user of users) {
				const patchesReadyToHarvest: FarmingPatchName[] = [];
				for (const patchType of Farming.farmingPatchNames) {
					const patch = user[Farming.getFarmingKeyFromName(patchType)] as IPatchData | null;
					if (!patch) continue;
					if (patch.plantTime < basePlantTime) continue;

					const storeHarvestablePlant = patch.lastPlanted;
					const planted = storeHarvestablePlant
						? (Farming.Plants.find(plants => stringMatches(plants.name, storeHarvestablePlant)) ??
							Farming.Plants.find(
								plants =>
									stringMatches(plants.name, storeHarvestablePlant) ||
									stringMatches(plants.name.split(' ')[0], storeHarvestablePlant)
							))
						: null;
					const difference = now - patch.plantTime;
					if (!planted) continue;
					if (difference < planted.growthTime * Time.Minute) continue;
					if (patch.wasReminded) continue;
					patchesReadyToHarvest.push(patchType);
				}

				if (patchesReadyToHarvest.length === 0) continue;
				const userUpdates: Partial<Record<FarmingPatchSettingsKey, Prisma.InputJsonValue>> = {};
				for (const patchType of patchesReadyToHarvest) {
					userUpdates[Farming.getFarmingKeyFromName(patchType)] = {
						...(user[Farming.getFarmingKeyFromName(patchType)] as unknown as IPatchData),
						wasReminded: true
					};
				}

				updates.push(
					prisma.user.updateMany({
						where: {
							id: user.id,
							NOT: { bitfield: { has: BitField.DisabledFarmingReminders } },
							AND: patchesReadyToHarvest.map(patchType => {
								const key = Farming.getFarmingKeyFromName(patchType);
								return { [key]: { equals: user[key] as Prisma.InputJsonValue } };
							})
						},
						data: userUpdates
					})
				);
				reminders.push({
					userId: user.id,
					content: `The following farming patches are ready to be harvested: ${patchesReadyToHarvest.join(', ')}.`,
					components: [
						new ButtonBuilder()
							.setLabel('Disable Reminders')
							.setStyle(ButtonStyle.Secondary)
							.setCustomId('DISABLE'),
						...patchesReadyToHarvest.map(patch =>
							new ButtonBuilder()
								.setLabel(`Harvest ${patch}`)
								.setStyle(ButtonStyle.Primary)
								.setCustomId(`FARMING_PATRON_HARVEST_${patch}`)
						)
					]
				});
			}
			const loopNs = process.hrtime.bigint() - loopStart;
			if (globalConfig.isProduction && reminders.length > 0) {
				const updated = await prisma.$transaction(updates);
				const pending = reminders.filter((_, index) => updated[index].count > 0);
				const batchSize = 5;
				for (let start = 0; start < pending.length; start += batchSize) {
					const batch = pending.slice(start, start + batchSize);
					for (const [index, reminder] of batch.entries()) {
						try {
							await globalClient.sendDm(reminder.userId, {
								content: reminder.content,
								components: reminder.components
							});
						} catch (error) {
							Logging.logError(error as Error);
						}
						if (start + index + 1 < pending.length) await sleep(Time.Second);
					}
				}
			}
			const totalNs = process.hrtime.bigint() - totalStart;
			Logging.logDebug(
				`Queries: UsersOldBitField: ${usersOldBitFieldNs}\tUsersRobochimp: ${usersRobochimpNs}\tTempTableNs: ${tempTableNs}\tElligiblesNs: ${eligiblesNs} LoopNs: ${loopNs} TotalNs: ${totalNs}`
			);
		}
	},
	{
		name: 'tame_activities',
		startupWait: Time.Second * 15,
		timer: null,
		interval: Time.Second * 5,
		cb: async () => {
			const tameTasks = await prisma.tameActivity.findMany({
				where: {
					finish_date: globalConfig.isProduction
						? {
								lt: new Date()
							}
						: undefined,
					completed: false
				},
				include: {
					tame: true
				},
				take: 5
			});

			await prisma.tameActivity.updateMany({
				where: {
					id: {
						in: tameTasks.map(i => i.id)
					}
				},
				data: {
					completed: true
				}
			});

			for (const task of tameTasks) {
				await runTameTask(task, new MTame(task.tame));
			}
		}
	},
	{
		name: 'ge_ticker',
		startupWait: Time.Second * 30,
		timer: null,
		interval: Time.Second * 10,
		cb: async () => {
			await GrandExchange.tick();
		}
	},
	{
		name: 'Analytics',
		timer: null,
		interval: Time.Hour * 4.44,
		startupWait: Time.Minute * 30,
		cb: async () => {
			await analyticsTick();
		}
	},
	{
		name: 'Presence Update',
		timer: null,
		interval: Time.Hour * 8.44,
		cb: async () => {
			globalClient.setPresence({ text: '/help' });
		}
	},
	{
		name: 'Economy Item Snapshot',
		timer: null,
		startupWait: Time.Minute * 20,
		interval: Time.Hour * 13.55,
		cb: async () => {
			await prisma.$executeRaw`INSERT INTO economy_item_banks (bank)
VALUES (get_economy_bank());`;
		}
	},
	{
		name: 'Cache G.E Prices',
		timer: null,
		interval: Time.Hour * 12.55,
		startupWait: Time.Minute * 25,
		cb: async () => {
			await cacheGEPrices();
		}
	},
	{
		name: 'Sync Slayer Mask LB',
		timer: null,
		interval: Time.Hour * 14.66,
		cb: async () => {
			syncSlayerMaskLeaderboardCache();
		}
	},
	{
		name: 'Upsert achievement diary data',
		timer: null,
		interval: Time.Second * 11,
		cb: async () => {
			const users = await prisma.$queryRaw<{ id: string }[]>`SELECT id
FROM users
WHERE CARDINALITY(completed_achievement_diaries) = 0
AND CARDINALITY(cl_array) >= 300
AND "QP" > 10
AND last_command_date > NOW() - INTERVAL '3 months'
ORDER BY CARDINALITY(cl_array) DESC
LIMIT 10;`;
			for (const { id } of users) {
				const mUser = await mUserFetch(id);
				await mUser.syncCompletedAchievementDiaries().catch(err => Logging.logError(err));
			}
		}
	}
];

async function runTicker(ticker: (typeof tickers)[number]): Promise<void> {
	let nextInterval = ticker.interval;
	try {
		if (globalClient.isShuttingDown) return;

		if (ticker.interval > Time.Minute * 1) {
			Logging.logDebug(`Running ${ticker.name} ticker`);
		}

		nextInterval = (await ticker.cb()) ?? ticker.interval;
	} catch (err) {
		Logging.logError(err as Error);
	} finally {
		if (ticker.timer) TimerManager.clearTimeout(ticker.timer);
		ticker.timer = TimerManager.setTimeout(runTicker, nextInterval, ticker);
	}
}

export function initTickers() {
	for (const ticker of tickers) {
		if (ticker.timer !== null) clearTimeout(ticker.timer);
		if (ticker.productionOnly && !globalConfig.isProduction) continue;

		ticker.timer = TimerManager.setTimeout(runTicker, ticker.startupWait ?? 1, ticker);
	}
}
