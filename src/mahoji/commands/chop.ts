import { IVY_MAX_TRIP_LENGTH_BOOST } from '@/lib/bso/bsoConstants.js';
import { defaultMaintenanceTimestamps, getGlobalGatheringSpeedBonus } from '@/lib/bso/commands/islandUpgrades.js';
import { InventionID, inventionItemBoost } from '@/lib/bso/skills/invention/inventions.js';

import { formatDuration, increaseNumByPercent, reduceNumByPercent, stringMatches } from '@oldschoolgg/toolkit';
import { Items, itemID, resolveItems } from 'oldschooljs';

import { determineWoodcuttingTime } from '@/lib/skilling/functions/determineWoodcuttingTime.js';
import Woodcutting from '@/lib/skilling/skills/woodcutting/woodcutting.js';
import type { WoodcuttingActivityTaskOptions } from '@/lib/types/minions.js';
import { formatTripDuration } from '@/lib/util/minionUtils.js';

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
				return Woodcutting.Logs.filter(i =>
					!value ? true : i.name.toLowerCase().includes(value.toLowerCase())
				).map(i => ({
					name: i.name,
					value: i.name
				}));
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
	run: async ({ options, user, channelId, rng }) => {
		const log = Woodcutting.Logs.find(
			log =>
				stringMatches(log.name, options.name) ||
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

		return response;
	}
});
