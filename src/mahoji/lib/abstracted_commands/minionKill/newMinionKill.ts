import { BSOItem } from '@/lib/bso/BSOItem.js';
import {
	defaultIslandUpgrades,
	defaultMaintenanceTimestamps,
	getBossSpeedBonus,
	getGlobalBossSpeedBonus,
	type IslandUpgradeTiers
} from '@/lib/bso/commands/islandUpgrades.js';
import { EBSOMonster } from '@/lib/bso/EBSOMonster.js';
import type { InventionID } from '@/lib/bso/skills/invention/inventions.js';

import type { ECombatOption } from '@oldschoolgg/schemas';
import { formatDuration, increaseNumByPercent, isWeekend, reduceNumByPercent, Time } from '@oldschoolgg/toolkit';
import { EItem, Items, itemID, Monsters } from 'oldschooljs';
import { mergeDeep } from 'remeda';
import * as z from 'zod';

import type { PlayerOwnedHouse } from '@/prisma/main.js';
import { BitField, type PvMMethod } from '@/lib/constants.js';
import { getSimilarItems } from '@/lib/data/similarItems.js';
import { checkRangeGearWeapon } from '@/lib/gear/functions/checkRangeGearWeapon.js';
import { revenantMonsters } from '@/lib/minions/data/killableMonsters/revs.js';
import { type AttackStyles, getAttackStylesContext } from '@/lib/minions/functions/index.js';
import { resolveAttackStyles } from '@/lib/minions/functions/resolveAttackStyles.js';
import type { KillableMonster } from '@/lib/minions/types.js';
import { wildySlayerOnlyMonsters } from '@/lib/slayer/constants.js';
import { SlayerTaskUnlocksEnum } from '@/lib/slayer/slayerUnlocks.js';
import { type CurrentSlayerInfo, determineCombatBoosts } from '@/lib/slayer/slayerUtil.js';
import type { GearBank } from '@/lib/structures/GearBank.js';
import { UpdateBank } from '@/lib/structures/UpdateBank.js';
import type { Peak } from '@/lib/util/peaks.js';
import { calculateSimpleMonsterDeathChance } from '@/lib/util/smallUtils.js';
import { killsRemainingOnTask } from '@/mahoji/lib/abstracted_commands/minionKill/calcTaskMonstersRemaining.js';
import {
	type PostBoostEffect,
	postBoostEffects
} from '@/mahoji/lib/abstracted_commands/minionKill/postBoostEffects.js';
import {
	CombatMethodOptionsSchema,
	speedCalculations
} from '@/mahoji/lib/abstracted_commands/minionKill/timeAndSpeed.js';

const newMinionKillReturnSchema = z.object({
	duration: z.number().int().positive(),
	quantity: z.number().int().positive(),
	isOnTask: z.boolean(),
	isInWilderness: z.boolean(),
	attackStyles: z.array(z.enum(['attack', 'strength', 'defence', 'magic', 'ranged'])),
	currentTaskOptions: CombatMethodOptionsSchema,
	messages: z.array(z.string()),
	updateBank: z.instanceof(UpdateBank)
});

export type MinionKillReturn = z.infer<typeof newMinionKillReturnSchema>;
export interface MinionKillOptions {
	islandUpgrades?: IslandUpgradeTiers;
	attackStyles: AttackStyles[];
	gearBank: GearBank;
	currentSlayerTask: CurrentSlayerInfo;
	monster: KillableMonster;
	isTryingToUseWildy: boolean;
	combatOptions: readonly ECombatOption[];
	inputPVMMethod: PvMMethod | undefined;
	monsterKC: number;
	poh: PlayerOwnedHouse;
	maxTripLength: number;
	inputQuantity?: number;
	slayerUnlocks: SlayerTaskUnlocksEnum[];
	favoriteFood: number[];
	bitfield: readonly BitField[];
	hasWildyEliteDiary: boolean;
	pkEvasionExperience: number;
	currentPeak: Peak;
	disabledInventions: InventionID[];
	rng: RNGProvider;
}

export function newMinionKillCommand(args: MinionKillOptions): string | MinionKillReturn {
	let {
		combatOptions,
		attackStyles,
		gearBank,
		currentSlayerTask,
		monster,
		isTryingToUseWildy,
		inputPVMMethod,
		maxTripLength,
		slayerUnlocks
	} = args;

	const osjsMon = Monsters.get(monster.id)!;
	let { primaryStyle, relevantGearStat } = getAttackStylesContext(attackStyles);
	const isOnTask =
		currentSlayerTask.assignedTask !== null &&
		currentSlayerTask.currentTask !== null &&
		currentSlayerTask.assignedTask.monsters.includes(monster.id);

	const canKillOffTask = slayerUnlocks.includes(SlayerTaskUnlocksEnum.OffTaskSlayer);

	if (monster.slayerOnly && !isOnTask && !canKillOffTask) {
		return `You can't kill ${monster.name}, because you're not on a slayer task.`;
	}

	if (monster.canBePked && !isTryingToUseWildy) {
		return `You can't kill ${monster.name} outside the wilderness. Use this instead: \`/k name:${monster.name} wilderness:True\``;
	}

	const isInWilderness = Boolean(
		isTryingToUseWildy || (isOnTask && currentSlayerTask.assignedTask?.wilderness) || monster.canBePked
	);

	if (!monster.wildy && isInWilderness) {
		return `You can't kill ${monster.name} in the wilderness.`;
	}

	if (wildySlayerOnlyMonsters.some(m => m.id === monster.id) && isInWilderness && !isOnTask) {
		return `${monster.name} can only be killed in the wilderness when on a slayer task.`;
	}

	const matchedRevenantMonster = revenantMonsters.find(m => m.id === monster.id);
	if (matchedRevenantMonster) {
		const weapon = gearBank.gear.wildy.equippedWeapon();
		const revRequiredWeaponAttackBonus = 10;
		if (!weapon) {
			return 'You have no weapon equipped in your Wildy outfit.';
		}

		if (weapon.equipment![relevantGearStat] < revRequiredWeaponAttackBonus) {
			const weaponAttackBonusName =
				primaryStyle === 'melee' ? 'Crush' : primaryStyle === 'range' ? 'Ranged' : 'Magic';
			const trainingStyleName =
				primaryStyle === 'melee' ? 'melee' : primaryStyle === 'range' ? 'ranged' : 'magic';
			return `You need a weapon in your Wildy outfit with at least +${revRequiredWeaponAttackBonus} ${weaponAttackBonusName} Attack to kill Revenants while training ${trainingStyleName}. Equip a better ${weaponAttackBonusName.toLowerCase()} weapon, or change your training style with \`/minion train\`.`;
		}
	}

	const isKillingJelly = monster.id === Monsters.Jelly.id;
	const isAbleToBurstInWilderness = isKillingJelly && isInWilderness;

	const combatMethods = determineCombatBoosts({
		cbOpts: combatOptions,
		monster,
		methods: [inputPVMMethod ?? 'none'],
		isOnTask,
		wildyBurst: isAbleToBurstInWilderness
	});

	attackStyles = resolveAttackStyles({
		monster,
		boostMethod: combatMethods,
		attackStyles
	});
	const { skillsAsLevels } = gearBank;
	if (combatMethods.includes('barrage') && skillsAsLevels.magic < 94) {
		return `You need 94 Magic to use Ice Barrage. You have ${skillsAsLevels.magic}`;
	}
	if (combatMethods.includes('burst') && skillsAsLevels.magic < 70) {
		return `You need 70 Magic to use Ice Burst. You have ${skillsAsLevels.magic}`;
	}
	if (combatMethods.includes('chinning') && skillsAsLevels.ranged < 65) {
		return `You need 65 Ranged to use Chinning method. You have ${skillsAsLevels.ranged}`;
	}

	const isBurstingOrBarraging = combatMethods.includes('burst') || combatMethods.includes('barrage');
	if (isBurstingOrBarraging && !monster.canBarrage) {
		if (isKillingJelly) {
			if (!isInWilderness) {
				return `${monster.name} can only be barraged or burst in the wilderness.`;
			}
		} else {
			return `${monster.name} cannot be barraged or burst.`;
		}
	}
	if (isBurstingOrBarraging && !isOnTask) {
		return `You can't barrage or burst ${monster.name}, because you're not on a slayer task.`;
	}

	const killsRemaining = currentSlayerTask
		? killsRemainingOnTask({
				isOnTask,
				monster,
				task: currentSlayerTask,
				slayerUnlocks
			})
		: null;

	if (!args.bitfield.includes(BitField.HasUnlockedYeti) && monster.id === EBSOMonster.YETI) {
		args.inputQuantity = 1;
	}

	const inventionsBeingUsed: InventionID[] = [];
	const ephemeralPostTripEffects: PostBoostEffect[] = [];

	const speedDurationResult = speedCalculations({
		...args,
		monsterKC: args.monsterKC,
		attackStyles,
		isOnTask,
		osjsMon,
		primaryStyle,
		isInWilderness: isInWilderness,
		combatMethods,
		relevantGearStat,
		addPostBoostEffect: (effect: PostBoostEffect) => ephemeralPostTripEffects.push(effect),
		addInvention: (invention: InventionID) => inventionsBeingUsed.push(invention),
		killsRemaining
	});
	if (typeof speedDurationResult === 'string') {
		return speedDurationResult;
	}

	const quantity = speedDurationResult.finalQuantity;
	let duration = speedDurationResult.timeToFinish * quantity;
	if (quantity > 1 && duration > maxTripLength) {
		return `You can't go on PvM trips longer than ${formatDuration(
			maxTripLength
		)}, try a lower quantity. Killing ${quantity}x would take ${formatDuration(duration)}. The highest amount you can do for ${monster.name} is ${Math.floor(maxTripLength / speedDurationResult.timeToFinish)}.`;
	}

	if (isWeekend()) {
		speedDurationResult.messages.push('10% for Weekend');
		duration *= 0.9;
	}

	if (monster.projectileUsage?.required) {
		const rangeCheck = checkRangeGearWeapon(gearBank.gear.range);
		if (typeof rangeCheck === 'string') {
			return `Your range gear isn't right: ${rangeCheck}`;
		}
		const usingBowfa = getSimilarItems(EItem.BOW_OF_FAERDHINEN_C).includes(rangeCheck.weapon.id);
		if (!gearBank.gear.range.get('ammo')?.item && !usingBowfa) {
			return `You need range ammo equipped to kill ${monster.name}.`;
		}

		const projectilesNeeded = usingBowfa ? 0 : monster.projectileUsage.calculateQuantity({ quantity });
		if (rangeCheck.ammo) {
			speedDurationResult.updateBank.itemCostBank.add(rangeCheck.ammo.item, projectilesNeeded);
			if (projectilesNeeded > rangeCheck.ammo.quantity) {
				return `You need ${projectilesNeeded.toLocaleString()}x ${Items.itemNameFromId(
					rangeCheck.ammo.item
				)} to kill ${quantity}x ${monster.name}, and you have ${rangeCheck.ammo.quantity.toLocaleString()}x equipped.`;
			}
		} else if (!usingBowfa) {
			return `You need ammo equipped to kill ${monster.name}.`;
		}
	}

	if (gearBank.gear.wildy.hasEquipped('Hellfire bow') && isInWilderness) {
		const arrowsNeeded = Math.ceil(duration / (Time.Second * 13));
		if (gearBank.gear.wildy.get('ammo')?.item !== BSOItem.HELLFIRE_ARROW) {
			return `You need Hellfire arrows equipped to kill ${monster.name} with a Hellfire bow.`;
		}
		const equippedAmmo = gearBank.gear.wildy.get('ammo')?.quantity ?? 0;
		if (equippedAmmo < arrowsNeeded) {
			return `You need ${arrowsNeeded}x Hellfire arrows equipped to kill ${monster.name}, but you only have ${equippedAmmo}x equipped.`;
		}
		speedDurationResult.updateBank.itemCostBank.add(BSOItem.HELLFIRE_ARROW, arrowsNeeded);
	}

	if (
		gearBank.gear.range.hasEquipped('Elderflame arrow') &&
		gearBank.gear.range.hasEquipped(['Elderflame bow', 'Starfire bow']) &&
		(monster.setupsUsed?.includes('range') || primaryStyle === 'range')
	) {
		const arrowsNeeded = Math.ceil(duration / (Time.Second * 13));
		const equippedAmmo = gearBank.gear.range.get('ammo')?.quantity ?? 0;
		if (equippedAmmo < arrowsNeeded) {
			return `You need ${arrowsNeeded}x Elderflame arrows equipped in your range gear to kill ${quantity}x ${monster.name}, but you only have ${equippedAmmo}x equipped.`;
		}
		speedDurationResult.updateBank.itemCostBank.add(itemID('Elderflame arrow'), arrowsNeeded);
	}

	for (const effect of [...postBoostEffects, ...ephemeralPostTripEffects]) {
		const result = effect.run({
			...args,
			duration,
			quantity,
			isOnTask,
			isInWilderness,
			osjsMon,
			primaryStyle,
			combatMethods,
			relevantGearStat,
			currentTaskOptions: speedDurationResult.currentTaskOptions,
			addInvention: (invention: InventionID) => inventionsBeingUsed.push(invention),
			killsRemaining,
			rng: args.rng
		});
		if (typeof result === 'string') return result;
		if (!result) continue;
		if (typeof result === 'string') {
			return result;
		}
		for (const boostResult of Array.isArray(result) ? result : [result]) {
			if (boostResult.changes) {
				speedDurationResult.currentTaskOptions = mergeDeep(
					speedDurationResult.currentTaskOptions,
					boostResult.changes
				);
				const newStyles = getAttackStylesContext(attackStyles);
				primaryStyle = newStyles.primaryStyle;
				relevantGearStat = newStyles.relevantGearStat;
			}

			if (boostResult.percentageReduction) {
				duration = reduceNumByPercent(duration, boostResult.percentageReduction);
			} else if (boostResult.percentageIncrease) {
				duration = increaseNumByPercent(duration, boostResult.percentageIncrease);
			}
			if (boostResult.charges) speedDurationResult.updateBank.chargeBank.add(boostResult.charges);
			if (boostResult.itemCost) speedDurationResult.updateBank.itemCostBank.add(boostResult.itemCost);
			if (boostResult.materialCost)
				speedDurationResult.updateBank.materialsCostBank.add(boostResult.materialCost);
			if (boostResult.message) speedDurationResult.messages.push(boostResult.message);
		}
	}

	const islandBossIDs = [
		EBSOMonster.ORYM,
		EBSOMonster.ORRODIL,
		EBSOMonster.CRYSTALLINE_SENTINEL,
		EBSOMonster.FUNGAL_BEHEMOTH,
		EBSOMonster.ELDER_MIMIC,
		EBSOMonster.BURNING_DOMINION
	];

	const islandUpgrades = args.islandUpgrades ?? defaultIslandUpgrades;
	const islandMaint = (args.islandUpgrades as any)?.maintenance ?? defaultMaintenanceTimestamps;
	const islandAssignment = (args.islandUpgrades as any)?.assignment ?? null;
	const isIslandBoss = islandBossIDs.includes(monster.id);
	const islandBossBonus = isIslandBoss
		? getBossSpeedBonus(islandUpgrades, islandMaint, islandAssignment)
		: getGlobalBossSpeedBonus(islandUpgrades, islandMaint, islandAssignment);
	if (islandBossBonus > 0) {
		duration = reduceNumByPercent(duration, islandBossBonus * 100);
		speedDurationResult.messages.push(
			`${(islandBossBonus * 100).toFixed(0)}% faster kills (${isIslandBoss ? 'Warcamp Fortifications' : 'Grand Conduit - Warcamp'})`
		);
	}

	duration = Math.ceil(duration);

	speedDurationResult.updateBank.itemCostBank.freeze();
	speedDurationResult.updateBank.itemLootBank.freeze();

	if (monster.deathProps) {
		const deathChance = calculateSimpleMonsterDeathChance({ ...monster.deathProps, currentKC: args.monsterKC });
		speedDurationResult.messages.push(`${deathChance.toFixed(1)}% chance of death`);
	}

	const result = newMinionKillReturnSchema.parse({
		duration,
		quantity,
		isOnTask,
		isInWilderness,
		attackStyles,
		currentTaskOptions: speedDurationResult.currentTaskOptions,
		messages: speedDurationResult.messages,
		updateBank: speedDurationResult.updateBank
	});

	return result;
}
