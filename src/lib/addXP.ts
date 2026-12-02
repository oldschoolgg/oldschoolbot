import { GLOBAL_BSO_XP_MULTIPLIER } from '@/lib/bso/bsoConstants.js';
import {
	divinersOutfit,
	empyreanOutfit,
	gorajanArcherOutfit,
	gorajanOccultOutfit,
	gorajanWarriorOutfit
} from '@/lib/bso/collection-log/main.js';
import { inventorOutfit } from '@/lib/bso/collection-log/minigames.js';
import {
	getPrismareXPBonus,
	type IslandMaintenanceTimestamps,
	type IslandUpgradeTiers
} from '@/lib/bso/commands/islandUpgrades.js';

import { bold } from '@oldschoolgg/discord';
import { Events, formatOrdinal, increaseNumByPercent, notEmpty, Time, toTitleCase } from '@oldschoolgg/toolkit';
import { convertLVLtoXP, convertXPtoLVL, type Item, Items, resolveItems, toKMB } from 'oldschooljs';

import { UserEventType } from '@/prisma/main/enums.js';
import type { User } from '@/prisma/main.js';
import { invalidateAutocompleteCache } from '@/discord/autocompleteCache.js';
import { BitField, globalConfig, MAX_LEVEL, MAX_LEVEL_XP, MAX_TOTAL_LEVEL, MAX_XP } from '@/lib/constants.js';
import { skillEmoji } from '@/lib/data/emojis.js';
import { getSimilarItems } from '@/lib/data/similarItems.js';
import type { AddXpParams } from '@/lib/minions/types.js';
import Skillcapes from '@/lib/skilling/skillcapes.js';
import { Skills } from '@/lib/skilling/skills/index.js';
import { type SkillNameType, SkillsArray } from '@/lib/skilling/types.js';
import { insertUserEvent } from '@/lib/util/userEvents.js';
import { degradeItem } from './degradeableItems.js';

const maxFilter = SkillsArray.map(s => `"skills.${s}" >= ${MAX_LEVEL_XP}`).join(' AND ');
const makeQuery = (ironman: boolean) => `SELECT count(id)::int
FROM users
WHERE ${maxFilter}
${ironman ? 'AND "minion.ironman" = true' : ''};`;

async function howManyMaxed() {
	const [normies, irons]: number[] = (
		await prisma.$transaction([
			prisma.$queryRawUnsafe<{ count: bigint }[]>(makeQuery(false)),
			prisma.$queryRawUnsafe<{ count: bigint }[]>(makeQuery(true))
		])
	)
		.map(i => i[0].count)
		.map(i => Number(i));

	return {
		normies,
		irons
	};
}

async function onMax(user: MUser) {
	const { normies, irons } = await howManyMaxed();

	const str = `🎉 ${
		user.usernameOrMention
	}'s minion just achieved level 120 in every skill, they are the **${formatOrdinal(normies)}** minion to be maxed${
		user.isIronman ? `, and the **${formatOrdinal(irons)}** ironman to max.` : '.'
	} 🎉`;

	globalClient.emit(Events.ServerNotification, str);
	globalClient.sendMessage(globalConfig.supportServerID, { content: str });
	const clientSettings = await ClientSettings.fetch({ maxing_message: true });
	globalClient.sendDm(user.id, clientSettings.maxing_message);
}

interface StaticXPBoost {
	item: Item;
	boostPercent: number;
	skill: SkillNameType;
}
const staticXPBoosts = new Map<SkillNameType, StaticXPBoost[]>().set('firemaking', [
	{
		item: Items.getOrThrow('Flame gloves'),
		boostPercent: 2.5,
		skill: 'firemaking'
	},
	{
		item: Items.getOrThrow('Ring of fire'),
		boostPercent: 2.5,
		skill: 'firemaking'
	}
]);

function calculatePrismareBoost(currentXP: number): number {
	const baseBoost = 10;
	const XP_50M = 50_000_000;
	const XP_200M = 200_000_000;

	if (currentXP < XP_50M) return baseBoost;

	const xpAbove50M = currentXP - XP_50M;
	const xpRange = XP_200M - XP_50M;
	const decayPercent = Math.min(1, xpAbove50M / xpRange);
	const boostReduction = (baseBoost - 1) * decayPercent;

	return Math.max(1, baseBoost - boostReduction);
}

const skillingOutfitBoosts = [
	{
		skill: 'fletching',
		outfit: resolveItems([
			"Fletcher's gloves",
			"Fletcher's boots",
			"Fletcher's legs",
			"Fletcher's top",
			"Fletcher's hat"
		]),
		individualBoost: 0.5,
		totalBoost: 3
	},
	{
		skill: 'invention',
		outfit: inventorOutfit,
		individualBoost: 0.5,
		totalBoost: 4
	},
	{
		skill: 'divination',
		outfit: divinersOutfit,
		individualBoost: 0.5,
		totalBoost: 4
	}
] as const;

const formatBonusPercent = (value: number) => (Number.isInteger(value) ? value.toString() : value.toFixed(1));

// Build list of all Master capes including combined capes.
const allMasterCapes = Skillcapes.map(i => i.masterCape)
	.map(msc => getSimilarItems(msc.id))
	.flat(Number.POSITIVE_INFINITY) as number[];

function getEquippedCapes(user: MUser): number[] {
	return Object.values(user.gear)
		.map(val => val.get('cape'))
		.filter(notEmpty)
		.map(i => i.item);
}

export async function addXP(user: MUser, params: AddXpParams): Promise<string> {
	if (params.minimal && user.bitfield.includes(BitField.ShowDetailedInfo)) {
		params = { ...params, minimal: false };
	}
	const currentXP = Number(user.user[`skills_${params.skillName}`]);
	const currentLevel = user.skillLevel(params.skillName);
	const currentTotalLevel = user.totalLevel;
	const multiplier = params.multiplier !== false;
	if (multiplier) {
		params.amount *= GLOBAL_BSO_XP_MULTIPLIER;
	}

	// Look for Mastery skill cape:
	let matchingCapeID: number | undefined;
	let masterCape: number | undefined;
	const skillCape = Skillcapes.find(cape => params.skillName === cape.skill)?.masterCape;

	if (skillCape && (multiplier || params.masterCapeBoost)) {
		const equippedCapes = getEquippedCapes(user);

		matchingCapeID = equippedCapes.find(
			cape => cape === skillCape.id || getSimilarItems(skillCape.id).includes(cape)
		);
		masterCape = matchingCapeID ?? allMasterCapes.find(cape => equippedCapes.includes(cape));
		if (masterCape) {
			params.amount = increaseNumByPercent(params.amount, matchingCapeID ? 8 : 3);
		}
	}
	const wildyOutfit = user.gear.wildy;
	const gorajanMeleeEquipped =
		user.gear.melee.hasEquipped(gorajanWarriorOutfit, true) || wildyOutfit.hasEquipped(gorajanWarriorOutfit, true);
	const gorajanRangeEquipped =
		user.gear.range.hasEquipped(gorajanArcherOutfit, true) || wildyOutfit.hasEquipped(gorajanArcherOutfit, true);
	const gorajanMageEquipped =
		user.gear.mage.hasEquipped(gorajanOccultOutfit, true) || wildyOutfit.hasEquipped(gorajanOccultOutfit, true);

	const empyreanMeleeEquipped = user.gear.melee.hasEquipped(empyreanOutfit, true);
	const effectiveMeleeEquipped = gorajanMeleeEquipped || empyreanMeleeEquipped;

	let gorajanBoost = false;
	const gorajanMeleeBoost =
		multiplier && ['attack', 'strength', 'defence'].includes(params.skillName) && effectiveMeleeEquipped;
	const gorajanRangeBoost = multiplier && params.skillName === 'ranged' && gorajanRangeEquipped;
	const gorajanMageBoost = multiplier && params.skillName === 'magic' && gorajanMageEquipped;
	const gorajanHpBoost =
		multiplier &&
		params.skillName === 'hitpoints' &&
		effectiveMeleeEquipped &&
		gorajanRangeEquipped &&
		gorajanMageEquipped;
	if (gorajanMeleeBoost || gorajanRangeBoost || gorajanMageBoost || gorajanHpBoost) {
		params.amount *= 2;
		gorajanBoost = true;
	}

	let islandXPBoostPercent = 0;
	if (multiplier && !params.artificial) {
		const rawUpgrades = user.user.island_upgrades as
			| (IslandUpgradeTiers & { maintenance?: IslandMaintenanceTimestamps })
			| null;
		if (rawUpgrades) {
			const timestamps = (rawUpgrades.maintenance ?? {}) as IslandMaintenanceTimestamps;
			const bonus = getPrismareXPBonus(rawUpgrades, timestamps);
			if (bonus > 0) {
				islandXPBoostPercent = bonus * 100;
				params.amount = increaseNumByPercent(params.amount, islandXPBoostPercent);
			}
		}
	}

	let totalFirstAgeBonus = 0;
	let originalFirstAgeEquipped = 0;
	const hasPrismareRing = user.hasEquipped('Prismare ring');

	let totalStaticBoost = 0;
	const staticBoostsApplied: string[] = [];
	let outfitBoostPercent = 0;
	for (const item of resolveItems([
		'First age tiara',
		'First age amulet',
		'First age cape',
		'First age bracelet',
		'First age ring'
	])) {
		if (user.hasEquipped(item)) {
			originalFirstAgeEquipped += 1;
			totalFirstAgeBonus += 1;
		}
	}
	if (hasPrismareRing) {
		originalFirstAgeEquipped += 1;
		totalFirstAgeBonus += 2;
	}
	if (originalFirstAgeEquipped === 5) {
		totalFirstAgeBonus += 1;
	}
	let newFirstAgeEquipped = 0;
	for (const item of resolveItems(['First age robe bottom', 'First age robe top'])) {
		if (user.hasEquipped(item)) {
			newFirstAgeEquipped += 1.5;
			totalFirstAgeBonus += 1.5;
		}
	}
	if (newFirstAgeEquipped === 3) {
		totalFirstAgeBonus += 1;
	}

	if (totalFirstAgeBonus > 0) params.amount = increaseNumByPercent(params.amount, totalFirstAgeBonus);

	const firmament = user.whichEquipped('Buried firmament');
	if (firmament) params.amount = increaseNumByPercent(params.amount, 1);

	let prismareBoostApplied = false;
	let prismareBoostPercent = 0;
	let prismareChargesUsed = 0;

	if (!params.artificial && multiplier && hasPrismareRing) {
		const currentCharges = Number(user.user.prismare_ring_charges || 0);
		const chargesNeeded = Math.max(1, Math.ceil(params.amount / 1000));

		if (currentCharges >= chargesNeeded) {
			const currentXP = Number(user.user[`skills_${params.skillName}`]);
			prismareBoostPercent = calculatePrismareBoost(currentXP);

			params.amount = increaseNumByPercent(params.amount, prismareBoostPercent);
			prismareBoostApplied = true;
			prismareChargesUsed = chargesNeeded;

			await degradeItem({
				item: Items.getOrThrow('Prismare ring'),
				chargesToDegrade: chargesNeeded,
				user
			});
		}
	}
	const boosts = staticXPBoosts.get(params.skillName);
	if (boosts && !params.artificial) {
		for (const booster of boosts) {
			if (user.hasEquippedOrInBank(booster.item.id)) {
				params.amount = increaseNumByPercent(params.amount, booster.boostPercent);
				totalStaticBoost += booster.boostPercent;
				staticBoostsApplied.push(`${booster.item.name} (+${formatBonusPercent(booster.boostPercent)}%)`);
			}
		}
	}

	const skillOutfit = skillingOutfitBoosts.find(i => i.skill === params.skillName);
	if (!params.artificial && skillOutfit) {
		const amountBoost = user.hasEquippedOrInBank(skillOutfit.outfit, 'every')
			? skillOutfit.totalBoost
			: skillOutfit.outfit.filter(i => user.hasEquippedOrInBank(i)).length * skillOutfit.individualBoost;
		outfitBoostPercent = amountBoost;
		params.amount = increaseNumByPercent(params.amount, amountBoost);
	}

	params.amount = Math.floor(params.amount);
	const name = toTitleCase(params.skillName);

	const skill = Object.values(Skills).find(skill => skill.id === params.skillName)!;

	const newXP = Math.min(MAX_XP, currentXP + params.amount);
	const totalXPAdded = newXP - currentXP;
	const newLevel = convertXPtoLVL(Math.floor(newXP), MAX_LEVEL);

	// Pre-MAX_XP
	let preMax = -1;
	if (totalXPAdded > 0) {
		preMax = totalXPAdded;
		await prisma.xPGain.create({
			data: {
				user_id: BigInt(user.id),
				skill: params.skillName,
				xp: Math.min(Math.floor(totalXPAdded), 2_147_483_647),
				artificial: params.artificial ? true : null,
				source: params.source
			},
			select: { id: true }
		});
	}

	// Post-MAX_XP
	if (params.amount - totalXPAdded > 0) {
		await prisma.xPGain.create({
			data: {
				user_id: BigInt(user.id),
				skill: params.skillName,
				xp: Math.min(Math.floor(params.amount - totalXPAdded), 2_147_483_647),
				artificial: params.artificial ? true : null,
				post_max: true,
				source: params.source
			},
			select: { id: true }
		});
	}

	// If they reached a XP milestone, send a server notification.
	if (preMax !== -1) {
		for (const XPMilestone of [200_000_000, 1_000_000_000, 2_000_000_000, 3_000_000_000, 4_000_000_000]) {
			if (newXP < XPMilestone) break;

			if (currentXP < XPMilestone && newXP >= XPMilestone) {
				globalClient.emit(
					Events.ServerNotification,
					`${skill.emoji} **${user.badgedUsername}'s** minion, ${
						user.minionName
					}, just achieved ${newXP.toLocaleString()} XP in ${toTitleCase(params.skillName)}!`
				);
				break;
			}
		}
	}

	// // If they just reached 99, send a server notification.
	// if (currentLevel < 99 && newLevel >= 99) {
	// 	const skillNameCased = toTitleCase(params.skillName);
	// 	const [usersWith] = await prisma.$queryRawUnsafe<
	// 		{
	// 			count: string;
	// 		}[]
	// 	>(`SELECT COUNT(*) FROM users WHERE "skills.${params.skillName}" >= ${LEVEL_99_XP};`);

	// 	let str = `${skill.emoji} **${user.usernameOrMention}'s** minion, ${
	// 		user.minionName
	// 	}, just achieved level 99 in ${skillNameCased}! They are the ${formatOrdinal(
	// 		parseInt(usersWith.count) + 1
	// 	)} to get 99 ${skillNameCased}.`;

	// 	if (user.isIronman) {
	// 		const [ironmenWith] = await prisma.$queryRawUnsafe<
	// 			{
	// 				count: string;
	// 			}[]
	// 		>(
	// 			`SELECT COUNT(*) FROM users WHERE "minion.ironman" = true AND "skills.${params.skillName}" >= ${LEVEL_99_XP};`
	// 		);
	// 		str += ` They are the ${formatOrdinal(parseInt(ironmenWith.count) + 1)} Ironman to get 99.`;
	// 	}
	// 	globalClient.emit(Events.ServerNotification, str);
	// }

	if (currentXP < MAX_XP && newXP >= MAX_XP) {
		await insertUserEvent({ userID: user.id, type: UserEventType.MaxXP, skill: skill.id });
	}

	// Announcements with nthUser
	for (const { type, value } of [
		{ type: 'lvl', value: 120 },
		{ type: 'xp', value: 500_000_000 },
		{ type: 'xp', value: 5_000_000_000 }
	]) {
		// Ignore check
		if (type === 'lvl') {
			if (newLevel < value || currentLevel >= value || newLevel < value) continue;
		} else if (newXP < value || currentXP >= value || newXP < value) continue;
		const skillNameCased = toTitleCase(params.skillName);
		let resultStr = '';
		let queryValue = 0;
		// Prepare the message to be sent
		if (type === 'lvl') {
			await insertUserEvent({ userID: user.id, type: UserEventType.MaxLevel, skill: skill.id });
			queryValue = convertLVLtoXP(value);
			resultStr += `${skill.emoji} **${user.usernameOrMention}'s** minion, ${
				user.minionName
			}, just achieved level ${value} in ${skillNameCased}! They are the {nthUser} to get level ${value} in ${skillNameCased}.${
				!user.isIronman ? '' : ` They are the {nthIron} Ironman to get level ${value} in ${skillNameCased}`
			}`;
		} else {
			queryValue = value;
			resultStr += `${skill.emoji} **${user.usernameOrMention}'s** minion, ${
				user.minionName
			}, just achieved ${toKMB(value)} XP in ${skillNameCased}! They are the {nthUser} to get ${toKMB(
				value
			)} in ${skillNameCased}.${
				!user.isIronman ? '' : ` They are the {nthIron} Ironman to get ${toKMB(value)} XP in ${skillNameCased}`
			}`;
		}
		// Query nthUser and nthIronman
		const [nthUser] = await prisma.$queryRawUnsafe<
			{
				count: string;
			}[]
		>(`SELECT COUNT(*)::int FROM users WHERE "skills.${params.skillName}" >= ${queryValue};`);
		resultStr = resultStr.replace('{nthUser}', formatOrdinal(Number(nthUser.count) + 1));
		if (user.isIronman) {
			const [nthIron] = await prisma.$queryRawUnsafe<
				{
					count: string;
				}[]
			>(
				`SELECT COUNT(*)::int FROM users WHERE "minion.ironman" = true AND "skills.${params.skillName}" >= ${queryValue};`
			);
			resultStr = resultStr.replace('{nthIron}', formatOrdinal(Number(nthIron.count) + 1));
		}
		globalClient.emit(Events.ServerNotification, resultStr);
	}

	if (currentXP >= MAX_XP) {
		let xpStr = '';
		if (params.duration && !params.minimal) {
			xpStr += `You received no XP because you have ${toKMB(MAX_XP)} ${name}XP already`;
			xpStr += ` Tracked ${params.amount.toLocaleString()}${skill.emoji}XP.`;
			let rawXPHr = (params.amount / (params.duration / Time.Minute)) * 60;
			rawXPHr = Math.floor(rawXPHr / 1000) * 1000;
			xpStr += ` (${toKMB(rawXPHr)}/Hr)`;
		} else {
			xpStr += `🚫 ${params.amount.toLocaleString()} ${params.skillName} XP`;
		}
		return xpStr;
	}

	await prisma.$queryRawUnsafe(
		`UPDATE users SET "skills.${params.skillName}" = ${Math.floor(newXP)} WHERE id = '${user.id}';`
	);
	if (newLevel !== currentLevel && ['construction', 'farming', 'thieving'].includes(params.skillName)) {
		invalidateAutocompleteCache(user.id);
	}
	(user.user as User)[`skills_${params.skillName}`] = BigInt(Math.floor(newXP));
	user.updateProperties();

	if (currentXP < MAX_XP && newXP === MAX_XP && Object.values(user.skillsAsXP).every(xp => xp === MAX_XP)) {
		globalClient.emit(
			Events.ServerNotification,
			bold(
				`🎉 ${skill.emoji}** ${user.badgedUsername}'s** minion, ${user.minionName}, just achieved the maximum possible total XP!`
			)
		);
		await insertUserEvent({ userID: user.id, type: UserEventType.MaxTotalXP });
	}

	let str = '';
	if (preMax !== -1) {
		str = params.minimal
			? `+${Math.ceil(params.amount).toLocaleString()} ${skillEmoji[params.skillName]}`
			: `You received ${Math.ceil(params.amount).toLocaleString()} ${skillEmoji[params.skillName]} XP.`;
		if (masterCape && !params.minimal) {
			str += ` You received ${matchingCapeID ? '8' : '3'}% bonus XP for having a ${Items.itemNameFromId(masterCape)}.`;
		}
		if (gorajanBoost && !params.minimal) {
			str += ' (2x boost from Gorajan armor)';
		}
		if (totalFirstAgeBonus > 0 && !params.minimal) {
			str += ` You received ${totalFirstAgeBonus}% bonus XP for First age outfit items.`;
		}
		if (firmament && !params.minimal) {
			str += ` You received 1% bonus XP from ${firmament.name}.`;
		}
		if (prismareBoostApplied && !params.minimal) {
			str += ` You received ${prismareBoostPercent.toFixed(1)}% bonus XP from your Prismare ring. (${prismareChargesUsed} charges used).`;
		}
		if (islandXPBoostPercent > 0 && !params.minimal) {
			str += ` You received ${formatBonusPercent(islandXPBoostPercent)}% bonus XP from the Astral Observatory.`;
		}
		if (outfitBoostPercent > 0 && !params.minimal) {
			str += ` You received ${formatBonusPercent(outfitBoostPercent)}% bonus XP for ${name} outfit pieces.`;
		}
		if (totalStaticBoost > 0 && !params.minimal) {
			str += ` You received bonus XP from ${staticBoostsApplied.join(', ')}.`;
		}

		if (params.duration) {
			let rawXPHr = (params.amount / (params.duration / Time.Minute)) * 60;
			rawXPHr = Math.floor(rawXPHr / 1000) * 1000;
			str += ` (${toKMB(rawXPHr)}/Hr)`;
		}

		if (currentTotalLevel < MAX_TOTAL_LEVEL && user.totalLevel >= MAX_TOTAL_LEVEL) {
			str += '\n\n**Congratulations, your minion has reached the maximum total level!**\n\n';
			await onMax(user);
		} else if (currentLevel !== newLevel) {
			str += params.minimal
				? `(Levelled up to ${newLevel})`
				: `\n**Congratulations! Your ${name} level is now ${newLevel}** 🎉`;
		}
	}
	return str;
}
