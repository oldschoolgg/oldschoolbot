import { BSOItem } from '@/lib/bso/BSOItem.js';
import { IVY_MAX_TRIP_LENGTH_BOOST } from '@/lib/bso/bsoConstants.js';
import { getUserChristmas, getUserChristmasSnow, setUserChristmas } from '@/lib/bso/christmas2026.js';
import { defaultMaintenanceTimestamps, getGlobalGatheringSpeedBonus } from '@/lib/bso/commands/islandUpgrades.js';
import { InventionID, inventionItemBoost } from '@/lib/bso/skills/invention/inventions.js';

import { ButtonBuilder, ButtonStyle, collectSingleInteraction, SpecialResponse } from '@oldschoolgg/discord';
import { formatDuration, increaseNumByPercent, reduceNumByPercent, stringMatches, Time } from '@oldschoolgg/toolkit';
import { Bank, Items, itemID, resolveItems } from 'oldschooljs';

import { chatBoxMessage, isAnimationFormat } from '@/lib/canvas/chatBoxMessage.js';
import { determineWoodcuttingTime } from '@/lib/skilling/functions/determineWoodcuttingTime.js';
import Woodcutting from '@/lib/skilling/skills/woodcutting/woodcutting.js';
import type { WoodcuttingActivityTaskOptions } from '@/lib/types/minions.js';
import { fetchUserStats } from '@/lib/util/fetchUserStats.js';
import { formatTripDuration } from '@/lib/util/minionUtils.js';

async function runInfernoAdzeTreeScene(interaction: MInteraction, user: MUser) {
	const messageIdPrefix = `CHRISTMAS_TREE_${user.id}_`;
	const interactionDeadline = Date.now() + Time.Second * 45;
	const animationFormat = isAnimationFormat(user.user.animation_format) ? user.user.animation_format : undefined;
	const firstHead = await chatBoxMessage({
		head: 'elf',
		content: 'You found the perfect tree, with a wonderful personality, and the sweetest eyes....',
		format: animationFormat
	});
	const firstMessage = await interaction.replyWithResponse({
		content: '',
		files: [firstHead],
		components: [
			new ButtonBuilder()
				.setCustomId(`${messageIdPrefix}TAKE_HOME`)
				.setLabel('Take Home')
				.setEmoji({ name: '🎄' })
				.setStyle(ButtonStyle.Success)
		],
		withResponse: true
	});
	if (!firstMessage?.message_id) return SpecialResponse.RespondedManually;
	const takeHomeTime = interactionDeadline - Date.now();
	const takeHome =
		takeHomeTime > 0
			? await collectSingleInteraction({
					interaction,
					messageId: firstMessage.message_id,
					channelId: interaction.channelId,
					users: [user.id],
					timeoutMs: takeHomeTime
				})
			: undefined;
	if (!takeHome) {
		const quiet = await chatBoxMessage({
			head: 'elf-sad',
			content: 'The forest falls silent.',
			format: animationFormat
		});
		await interaction.baseEditReply({ content: '', files: [quiet], clearAttachments: true, components: [] });
		return SpecialResponse.RespondedManually;
	}
	await takeHome.silentButtonAck();
	await fetchUserStats(user.id);
	const eventData = getUserChristmas(user);
	const count = Number(eventData.holly_kills?.count ?? 0) + 1;
	const last = Date.now();
	await setUserChristmas(user, { ...eventData, holly_kills: { count, last } });
	void Logging.logNote({
		event: 'burned Holly alive',
		username: user.username ?? 'Unknown',
		userId: user.id,
		interaction,
		messageId: firstMessage.message_id,
		data: { tree_burn_count: count }
	}).catch(error => Logging.logError(error));
	const burnMessage = await chatBoxMessage({
		head: 'elf-sad',
		content:
			'....but your fiery adze left her cremated in a pile of soul ash and dust. You definitely heard a faint, then a shrill scream... finally a soft cry as the flames enveloped her arms and limbs. 💀',
		format: animationFormat
	});
	await user.transactItems({ itemsToAdd: new Bank().add(BSOItem.HOLLY_ASH), collectionLog: true });
	const oopsMessage = await interaction.followUp({
		content: '',
		files: [burnMessage],
		clearAttachments: true,
		components: [
			new ButtonBuilder()
				.setCustomId(`${messageIdPrefix}OOPS`)
				.setLabel('Oops')
				.setEmoji({ name: '💀' })
				.setStyle(ButtonStyle.Danger)
		]
	});
	const oopsTime = interactionDeadline - Date.now();
	console.log('oopsTime', formatDuration(oopsTime));
	const oops =
		oopsTime > 0
			? await collectSingleInteraction({
					interaction,
					messageId: oopsMessage.id,
					channelId: interaction.channelId,
					users: [user.id],
					timeoutMs: oopsTime
				})
			: undefined;
	console.log(`oops: ${oops ? 'true' : 'false'}`, oops);
	const silent = await chatBoxMessage({
		head: 'elf-sad',
		content: 'The forest falls silent.',
		format: animationFormat
	});
	if (!oops) {
		console.log('no time left i guess');
		await interaction.baseEditReply({ message: oopsMessage, components: [] });
		await interaction.followUp({ content: '', files: [silent] });
		return SpecialResponse.RespondedManually;
	}
	await oops.silentButtonAck();

	await interaction.followUp({ content: '', files: [silent] });
	return SpecialResponse.RespondedManually;
}

const axes = [
	{
		id: itemID('Dwarven greataxe'),
		multiplier: 8,
		wcLvl: 99
	},
	{
		id: itemID('Crystal axe'),
		multiplier: 4,
		wcLvl: 71
	},
	{
		id: itemID('Infernal axe'),
		multiplier: 3.75,
		wcLvl: 61
	},
	{
		id: itemID('Dragon axe'),
		multiplier: 3.75,
		wcLvl: 61
	},
	{
		id: itemID('Rune axe'),
		multiplier: 3.5,
		wcLvl: 41
	},
	{
		id: itemID('Adamant axe'),
		multiplier: 3,
		wcLvl: 31
	},
	{
		id: itemID('Mithril axe'),
		multiplier: 2.5,
		wcLvl: 21
	},
	{
		id: itemID('Black axe'),
		multiplier: 2.25,
		wcLvl: 11
	},
	{
		id: itemID('Steel axe'),
		multiplier: 2,
		wcLvl: 6
	},
	{
		id: itemID('Iron axe'),
		multiplier: 1.5,
		wcLvl: 1
	},
	{
		id: itemID('Bronze axe'),
		multiplier: 1,
		wcLvl: 1
	}
];

export const chopCommand = defineCommand({
	name: 'chop',
	description: 'Chop logs using the Woodcutting skill.',
	attributes: {
		requiresMinion: true,
		requiresMinionNotBusy: true,
		examples: ['/chop name:Logs']
	},
	options: [
		{
			type: 'String',
			name: 'name',
			description: 'The tree you want to chop.',
			required: true,
			autocomplete: async ({ value }: StringAutoComplete) => {
				const matches = Woodcutting.Logs.filter(i =>
					!value ? true : i.name.toLowerCase().includes(value.toLowerCase())
				).map(i => ({
					name: i.name,
					value: i.name
				}));
				if (!value || 'tree'.includes(value.toLowerCase()))
					matches.push({ name: 'Tree (holiday search)', value: 'tree' });
				return matches;
			}
		},
		{
			type: 'Integer',
			name: 'quantity',
			description: 'The quantity of logs you want to chop (optional).',
			required: false,
			min_value: 1,
			max_value: 100_000
		},
		{
			type: 'Boolean',
			name: 'powerchop',
			description: 'Set this to true to powerchop. Higher xp/hour, No loot (default false, optional).',
			required: false
		},
		{
			type: 'Boolean',
			name: 'forestry_events',
			description: 'Set this to true to participate in forestry events. (default false, optional).',
			required: false
		},
		{
			type: 'String',
			name: 'twitchers_gloves',
			description: "Change the settings of your Twitcher's gloves. (default egg, optional)",
			required: false,
			choices: Woodcutting.twitchersGloves.map(i => ({ name: `${i} nest`, value: i }))
		}
	],
	run: async ({ options, user, channelId, rng, interaction }) => {
		const log = Woodcutting.Logs.find(
			log =>
				stringMatches(log.name, options.name) ||
				(log.id === itemID('Logs') && stringMatches('tree', options.name)) ||
				stringMatches(log.name.split(' ')[0], options.name) ||
				log.aliases?.some(a => stringMatches(a, options.name))
		);

		if (!log) return "That's not a valid log to chop.";

		let { quantity, powerchop, forestry_events, twitchers_gloves } = options;

		const skills = user.skillsAsLevels;

		if (skills.woodcutting < log.level) {
			return `${user.minionName} needs ${log.level} Woodcutting to chop ${log.name}.`;
		}

		const { QP } = user;
		if (QP < log.qpRequired) {
			return `${user.minionName} needs ${log.qpRequired} QP to cut ${log.name}.`;
		}

		if (log.customReq) {
			const res = await log.customReq(user);
			if (typeof res === 'string') return res;
		}

		if (twitchers_gloves && !user.hasEquipped("Twitcher's gloves")) {
			return "You need to have Twitcher's gloves equipped to use them.";
		}

		let forestRecoveryMessage = false;
		if (log.id === itemID('Logs') && !user.cl.has(BSOItem.SOLSTICE_TREE)) {
			const personal = getUserChristmasSnow(user);
			if (personal >= 250) {
				await fetchUserStats(user.id);
				const settings = getUserChristmas(user);
				const kills = settings.holly_kills as { count: number; last: number } | undefined;
				const lastKill = kills?.last;
				const recoveryDuration = Time.Hour * 48 * 2 ** Math.max(0, Number(kills?.count ?? 1) - 1);
				if (lastKill && Date.now() < lastKill + recoveryDuration) {
					forestRecoveryMessage = true;
				} else {
					const hasInfernoAdze = user.hasEquipped('Inferno adze');
					const superiorAdze = hasInfernoAdze
						? null
						: await inventionItemBoost({
								user,
								inventionID: InventionID.SuperiorInfernoAdze,
								duration: Time.Second * 30
							});
					if (hasInfernoAdze || superiorAdze?.success) {
						return runInfernoAdzeTreeScene(interaction, user);
					}
					const duration = rng.randInt(30, 59) * Time.Second;
					await ActivityManager.startTrip<WoodcuttingActivityTaskOptions>({
						logID: log.id,
						userID: user.id,
						channelId,
						quantity: 0,
						forestry: false,
						duration,
						fakeDurationMin: duration,
						fakeDurationMax: duration,
						christmasTreeSearch: true,
						type: 'Woodcutting'
					});
					return `${user.minionName} is looking for the best tree and will be back soon.`;
				}
			}
		}

		const boosts = [];

		let wcLvl = skills.woodcutting;
		const farmingLvl = user.skillsAsLevels.farming;
		const pekyBoost = user.usingPet('Peky');

		// Ivy, Redwood logs, Logs, Sulliuscep, Farming patches, Woodcutting guild don't spawn forestry events
		if (
			!forestry_events ||
			resolveItems(['Redwood logs', 'Logs']).includes(log.id) ||
			log.lootTable ||
			log.name === 'Ivy'
		) {
			forestry_events = false;
			// Invisible wc boost for woodcutting guild
			if (skills.woodcutting >= 60 && log.wcGuild) {
				boosts.push('+7 invisible WC lvls at the Woodcutting guild');
				wcLvl += 7;
			}
			// 1.5 tick hardwood at 92 wc, 1.5t is only possible at farming patches
			if (skills.woodcutting >= 92) {
				if (resolveItems('Teak logs').includes(log.id) && farmingLvl >= 35) {
					boosts.push('1.5t woodcutting teak trees with 92+ wc & 35+ farming');
				}
				if (resolveItems('Mahogany logs').includes(log.id) && farmingLvl >= 55) {
					boosts.push('1.5t woodcutting mahogany trees with 92+ wc & 55+ farming');
				}
			}
		} else {
			boosts.push(
				`Participating in Forestry events${
					pekyBoost ? " (uniques are 5x as common thanks to Peky's help)" : ''
				}`
			);
		}

		// Default bronze axe, last in the array
		let axeMultiplier = 1;
		boosts.push(`**${axeMultiplier}x** success multiplier for Bronze axe`);
		const maxTripLength = await user.calcMaxTripLength('Woodcutting');

		if (user.hasEquippedOrInBank(['Drygore axe'])) {
			const [predeterminedTotalTime] = determineWoodcuttingTime({
				quantity,
				user,
				log,
				axeMultiplier: 10,
				powerchopping: Boolean(powerchop),
				forestry: forestry_events,
				woodcuttingLvl: wcLvl,
				maxTripLength,
				rng
			});
			const boostRes = await inventionItemBoost({
				user,
				inventionID: InventionID.DrygoreAxe,
				duration: predeterminedTotalTime
			});
			if (boostRes.success) {
				axeMultiplier = 10;
				boosts.pop();
				boosts.push(`**10x** success multiplier for Drygore axe (${boostRes.messages})`);
			} else {
				axeMultiplier = 8;
				boosts.pop();
				boosts.push('**8x** success multiplier for Dwarven greataxe');
			}
		} else {
			for (const axe of axes) {
				if (!user.hasEquippedOrInBank([axe.id]) || skills.woodcutting < axe.wcLvl) continue;
				axeMultiplier = axe.multiplier;
				boosts.pop();
				boosts.push(`**${axeMultiplier}x** success multiplier for ${Items.itemNameFromId(axe.id)}`);
				break;
			}
		}

		// Ivy choping
		if (!forestry_events && log.name === 'Ivy') {
			boosts.push(`+${formatDuration(IVY_MAX_TRIP_LENGTH_BOOST, true)} max trip length for Ivy`);
			powerchop = false;
			if (user.owns('Herbicide')) {
				axeMultiplier = Math.ceil(axeMultiplier * 2.7);
				boosts.push('3x faster Ivy chopping for using Herbicide');
			}
		}

		if (!powerchop) {
			powerchop = false;
			if (user.hasEquippedOrInBank('Forestry basket') || user.hasEquippedOrInBank('Log basket')) {
				if (log.name === 'Redwood Logs') {
					boosts.push(
						`+10 trip minutes for having a ${
							user.hasEquippedOrInBank('Forestry basket') ? 'Forestry basket' : 'Log basket'
						}`
					);
				} else {
					boosts.push(
						`+5 trip minutes for having a ${
							user.hasEquippedOrInBank('Forestry basket') ? 'Forestry basket' : 'Log basket'
						}`
					);
				}
			}
		} else {
			boosts.push('**Powerchopping**');
		}

		const rawUpgrades = (user.user.island_upgrades ?? {}) as any;
		const islandMaint = rawUpgrades.maintenance ?? defaultMaintenanceTimestamps;
		const islandAssign = rawUpgrades.assignment ?? null;
		const globalGatherBonus = getGlobalGatheringSpeedBonus(rawUpgrades, islandMaint, islandAssign);
		if (globalGatherBonus > 0) {
			axeMultiplier *= 1 + globalGatherBonus;
			boosts.push(
				`${(globalGatherBonus * 100).toFixed(0)}% faster chopping for Grand Conduit (Expedition Outfitters)`
			);
		}

		// Calculate the time it takes to chop specific quantity or as many as possible

		const [timeToChop, newQuantity] = determineWoodcuttingTime({
			quantity,
			user,
			log,
			axeMultiplier,
			powerchopping: powerchop,
			forestry: forestry_events,
			woodcuttingLvl: wcLvl,
			maxTripLength,
			rng
		});

		const duration = timeToChop;

		const fakeDurationMin = quantity ? rng.randomVariation(reduceNumByPercent(duration, 25), 20) : duration;
		const fakeDurationMax = quantity ? rng.randomVariation(increaseNumByPercent(duration, 25), 20) : duration;

		await ActivityManager.startTrip<WoodcuttingActivityTaskOptions>({
			logID: log.id,
			userID: user.id,
			channelId,
			quantity: newQuantity,
			iQty: options.quantity ? options.quantity : undefined,
			powerchopping: powerchop === true ? true : undefined,
			forestry: forestry_events,
			twitchers: twitchers_gloves,
			duration,
			fakeDurationMin: Math.floor(fakeDurationMin),
			fakeDurationMax: Math.floor(fakeDurationMax),
			type: 'Woodcutting'
		});

		let response = `${user.minionName} is now chopping ${log.name} until your minion ${
			quantity ? `chopped ${newQuantity}x or gets tired` : 'is satisfied'
		}, they are expected to finish ${
			quantity
				? `between ${formatTripDuration(user, fakeDurationMin)} **and** ${formatTripDuration(user, fakeDurationMax)}`
				: formatTripDuration(user, duration)
		}.`;

		if (boosts.length > 0) {
			response += `\n\n**Boosts:** ${boosts.join(', ')}.`;
		}
		if (forestRecoveryMessage) {
			response +=
				'\n\nThe spirit of the forest has been eviscerated. No one is going to Celebirate  this Christmas.';
		}

		return response;
	}
});
