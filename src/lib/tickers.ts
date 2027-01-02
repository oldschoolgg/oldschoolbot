import { ButtonBuilder, ButtonStyle } from '@oldschoolgg/discord';
import { RoboChimpBit, stringMatches, Time } from '@oldschoolgg/toolkit';
import { TimerManager } from '@sapphire/timer-manager';

import type { User } from '@/prisma/main.js';
import { analyticsTick } from '@/lib/analytics.js';
import { BOT_TYPE, Channel, globalConfig } from '@/lib/constants.js';
import { GrandExchange } from '@/lib/grandExchange.js';
import { cacheGEPrices } from '@/lib/marketPrices.js';
import { collectMetrics } from '@/lib/metrics.js';
import { syncRolesIfDue } from '@/lib/rolesTask.js';
import { runCommand } from '@/lib/settings/settings.js';
import { Farming } from '@/lib/skilling/skills/farming/index.js';
import type { FarmingPatchName, FarmingPatchSettingsKey } from '@/lib/skilling/skills/farming/utils/farmingHelpers.js';
import type { IPatchData } from '@/lib/skilling/skills/farming/utils/types.js';
import { MUserClass } from '@/lib/user/MUser.js';
import { handleGiveawayCompletion } from '@/lib/util/giveaway.js';

// let lastMessageID: string | null = null;
// let lastMessageGEID: string | null = null;
// const supportEmbed = new EmbedBuilder()
// 	.setAuthor({ name: '⚠️ ⚠️ ⚠️ ⚠️ READ THIS ⚠️ ⚠️ ⚠️ ⚠️' })
// 	.addFields({
// 		name: '📖 Read the FAQ',
// 		value: 'The FAQ answers commonly asked questions: https://wiki.oldschool.gg/getting-started/faq/ - also make sure to read the other pages of the website, which might contain the information you need.'
// 	})
// 	.addFields({
// 		name: '🔎 Search',
// 		value: 'Search this channel first, you might find your question has already been asked and answered.'
// 	})
// 	.addFields({
// 		name: '💬 Ask',
// 		value: "If your question isn't answered in the FAQ, and you can't find it from searching, simply ask your question and wait for someone to answer. If you don't get an answer, you can post your question again."
// 	})
// 	.addFields({
// 		name: '⚠️ Dont ping anyone',
// 		value: 'Do not ping mods, or any roles/people in here. You will be muted. Ask your question, and wait.'
// 	});

// const geEmbed = new EmbedBuilder()
// 	.setAuthor({ name: '⚠️ ⚠️ ⚠️ ⚠️ READ THIS ⚠️ ⚠️ ⚠️ ⚠️' })
// 	.addFields({
// 		name: "⚠️ Don't get scammed",
// 		value: 'Beware of people "buying out banks" or buying lots of skilling supplies, which can be worth a lot more in the bot than they pay you. Skilling supplies are often worth a lot more than they are ingame. Don\'t just trust that they\'re giving you a fair price.'
// 	})
// 	.addFields({
// 		name: '🔎 Search',
// 		value: 'Search this channel first, someone might already be selling/buying what you want.'
// 	})
// 	.addFields({
// 		name: '💬 Read the rules/Pins',
// 		value: 'Read the pinned rules/instructions before using the channel.'
// 	})
// 	.addFields({
// 		name: 'Keep Ads Short',
// 		value: 'Keep your ad less than 10 lines long, as short as possible.'
// 	});

/**
 * Tickers should idempotent, and be able to run at any time.
 */
/** Accounts whose patron tier (3 or higher) or premium time earns farming reminders, plus their linked accounts. */
async function fetchFarmingReminderPatronIDs(): Promise<string[]> {
	const patrons = await roboChimpClient.user.findMany({
		where: {
			OR: [
				{
					bits: {
						hasSome: [
							RoboChimpBit.MagnaTier3,
							RoboChimpBit.MagnaTier4,
							RoboChimpBit.MagnaTier5,
							RoboChimpBit.MagnaTier6,
							RoboChimpBit.CyrTier3,
							RoboChimpBit.CyrTier4,
							RoboChimpBit.CyrTier5,
							RoboChimpBit.CyrTier6,
							RoboChimpBit.CyrTier7
						]
					}
				},
				{ premium_time: { some: { tier: { gte: 3 }, expires_at: { gt: new Date() } } } }
			]
		},
		select: { id: true, user_group_id: true }
	});
	const groupIDs = patrons.flatMap(patron => (patron.user_group_id ? [patron.user_group_id] : []));
	const linked = groupIDs.length
		? await roboChimpClient.user.findMany({
				where: { user_group_id: { in: groupIDs } },
				select: { id: true }
			})
		: [];
	return [...new Set([...patrons, ...linked].map(account => account.id.toString()))];
}

export const tickers: {
	name: string;
	startupWait?: number;
	interval: number;
	timer: NodeJS.Timeout | null;
	productionOnly?: true;
	cb: () => Promise<number | void>;
}[] = [
	...(BOT_TYPE === 'OSB'
		? [
				{
					name: 'sync_roles',
					timer: null,
					productionOnly: true as const,
					interval: Time.Hour,
					cb: syncRolesIfDue
				}
			]
		: []),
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
		interval: Time.Minute,
		cb: async () => {
			const settings = await ClientSettings.fetch({ shutdown: true });
			if (!settings.shutdown) return;
			await ClientSettings.update({ shutdown: false });

			const adminUser = await mUserFetch(globalConfig.adminUserIDs[0]);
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
					await globalClient.sendMessage(
						Channel.BotLogs,
						typeof message === 'string' ? { content: message } : message
					);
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
		startupWait: Time.Second * 10,
		timer: null,
		interval: globalConfig.isProduction ? Time.Second * 5 : 500,
		cb: async () => {
			await ActivityManager.processPendingActivities();
		}
	},
	{
		name: 'farming_reminder_ticker',
		startupWait: Time.Minute,
		interval: Time.Minute * 3.5,
		timer: null,
		cb: async () => {
			const basePlantTime = 1_626_556_507_451;
			const now = Date.now();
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
			const patronIDs = await fetchFarmingReminderPatronIDs();
			const users = await prisma.$queryRawUnsafe<User[]>(
				`SELECT *
FROM users u
WHERE
  (u.id = ANY($1::text[]) OR bitfield && ARRAY[
    7   -- Moderator
  ]::int[])
AND last_command_date > now() - INTERVAL '5 days'
AND EXISTS (
  SELECT 1
  FROM farmed_crop fc
  WHERE fc.user_id = u.id
    AND fc.date_planted > now() - INTERVAL '2 days'
)
AND NOT (bitfield @> ARRAY[
    37  -- DisabledFarmingReminders
]::int[])
AND (
  ${keys.map(_key => `("${_key}" IS NOT NULL AND NOT "${_key}"::jsonb ? 'wasReminded')`).join(' OR ')}
)
ORDER BY random()
LIMIT 10;`,
				patronIDs
			);
			for (const u of users) {
				const user = new MUserClass(u);
				const { patches } = Farming.getFarmingInfoFromUser(user);

				const patchesReadyToHarvest: FarmingPatchName[] = [];
				for (const patchType of Farming.farmingPatchNames) {
					const patch = patches[patchType];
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
				const userUpdates: Partial<Record<FarmingPatchSettingsKey, IPatchData>> = {};
				for (const patchType of patchesReadyToHarvest) {
					userUpdates[Farming.getFarmingKeyFromName(patchType)] = {
						...patches[patchType],
						wasReminded: true
					};
				}

				if (globalConfig.isProduction) {
					await globalClient.sendDm(user.id, {
						content: `The following farming patches are ready to be harvested: ${patchesReadyToHarvest.join(', ')}.`,
						components: [
							new ButtonBuilder()
								.setLabel('Disable Reminders')
								.setStyle(ButtonStyle.Secondary)
								.setCustomId('DISABLE'),
							...patchesReadyToHarvest.map(_p =>
								new ButtonBuilder()
									.setLabel(`Harvest ${_p}`)
									.setStyle(ButtonStyle.Primary)
									.setCustomId(`FARMING_PATRON_HARVEST_${_p}`)
							)
						]
					});
				}
			}
		}
	},
	// TEMPORARILY DISABLE
	// {
	// 	name: 'support_channel_messages',
	// 	timer: null,
	// 	startupWait: Time.Second * 22,
	// 	interval: Time.Minute * 20,
	// 	productionOnly: true,
	// 	cb: async () => {
	// 		const messages = await globalClient.fetchChannelMessages(Channel.HelpAndSupport, { limit: 10 })!;
	// 		if (messages.some(m => m.author_id === globalClient.applicationId)) return;
	// 		if (lastMessageID) {
	// 			await globalClient.deleteMessage(Channel.HelpAndSupport, lastMessageID).catch(noOp);
	// 		}

	// 		const res = await globalClient.sendMessage(Channel.HelpAndSupport, {
	// 			embeds: [supportEmbed],
	// 			components: informationalButtons
	// 		});
	// 		if (!res) return;

	// 		lastMessageID = res.id;
	// 	}
	// },
	// {
	// 	name: 'ge_channel_messages',
	// 	startupWait: Time.Second * 19,
	// 	timer: null,
	// 	interval: Time.Minute * 20,
	// 	productionOnly: true,
	// 	cb: async () => {
	// 		const messages = await globalClient.fetchChannelMessages(Channel.GrandExchange, { limit: 10 })!;
	// 		if (messages.some(m => m.author_id === globalClient.applicationId)) return;
	// 		if (lastMessageGEID) {
	// 			await globalClient.deleteMessage(Channel.GrandExchange, lastMessageGEID).catch(noOp);
	// 		}

	// 		const res = await globalClient.sendMessage(Channel.GrandExchange, {
	// 			embeds: [geEmbed]
	// 		});
	// 		if (!res) return;

	// 		lastMessageGEID = res.id;
	// 	}
	// },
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

		if (ticker.interval > Time.Minute * 30) {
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
