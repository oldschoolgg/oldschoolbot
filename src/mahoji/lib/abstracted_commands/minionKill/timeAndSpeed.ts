import { MaterialBank } from '@/lib/bso/skills/invention/MaterialBank.js';

import {
	calcWhatPercent,
	increaseNumByPercent,
	isObject,
	reduceNumByPercent,
	round,
	sumArr
} from '@oldschoolgg/toolkit';
import { Bank, Monsters } from 'oldschooljs';
import { mergeDeep } from 'remeda';
import * as z from 'zod';

import { SlayerActivityConstants } from '@/lib/minions/data/combatConstants.js';
import { type AttackStyles, getAttackStylesContext } from '@/lib/minions/functions/index.js';
import reducedTimeFromKC from '@/lib/minions/functions/reducedTimeFromKC.js';
import type { Consumable } from '@/lib/minions/types.js';
import { ChargeBank } from '@/lib/structures/Bank.js';
import { UpdateBank } from '@/lib/structures/UpdateBank.js';
import type { SkillsRequired } from '@/lib/types/index.js';
import { getItemCostFromConsumables } from '@/mahoji/lib/abstracted_commands/minionKill/handleConsumables.js';
import {
	type BoostArgs,
	type BoostResult,
	type CombatMethodOptions,
	mainBoostEffects
} from '@/mahoji/lib/abstracted_commands/minionKill/speedBoosts.js';

export const CombatMethodOptionsSchema = z.object({
	bob: z.nativeEnum(SlayerActivityConstants).optional(),
	usingCannon: z.boolean().optional(),
	cannonMulti: z.boolean().optional(),
	chinning: z.boolean().optional(),
	hasWildySupplies: z.boolean().optional(),
	died: z.boolean().optional(),
	pkEncounters: z.number().int().min(0).optional(),
	isInWilderness: z.boolean().optional()
});

const schema = z.object({
	timeToFinish: z.number().int().positive(),
	messages: z.array(z.string()),
	currentTaskOptions: CombatMethodOptionsSchema,
	finalQuantity: z.number().int().positive().min(1),
	confirmations: z.array(z.string()),
	updateBank: z.instanceof(UpdateBank)
});

function applySkillBoost(skillsAsLevels: SkillsRequired, duration: number, styles: AttackStyles[]): [number, string] {
	const skillTotal = sumArr(styles.map(s => skillsAsLevels[s]));
	let newDuration = duration;
	let str = '';
	let percent = round(calcWhatPercent(skillTotal, styles.length * 99), 2);
	if (percent < 50) {
		percent = 50 - percent;
		newDuration = increaseNumByPercent(newDuration, percent);
		str = `-${percent.toFixed(2)}% for low stats`;
	} else {
		percent = Math.min(15, percent / 6.5);
		newDuration = reduceNumByPercent(newDuration, percent);
		str = `${percent.toFixed(2)}% for stats`;
	}
	return [newDuration, str];
}

function isBoostResult(obj: unknown): obj is BoostResult {
	return isObject(obj) && ('percentageReduction' in obj || 'percentageIncrease' in obj);
}

export function speedCalculations(args: Omit<BoostArgs, 'currentTaskOptions'>) {
	const { monster, monsterKC, attackStyles, gearBank, maxTripLength, inputQuantity, isInWilderness } = args;
	const { skillsAsLevels } = args.gearBank;
	const messages: string[] = [];
	let [timeToFinish, percentReduced] = reducedTimeFromKC(monster, monsterKC);
	const [newTime, skillBoostMsg] = applySkillBoost(skillsAsLevels, timeToFinish, attackStyles);
	timeToFinish = newTime;
	messages.push(skillBoostMsg);
	if (monster.id === Monsters.Yama.id) {
		if (skillsAsLevels.agility >= 83) {
			timeToFinish = reduceNumByPercent(timeToFinish, 12);
			messages.push('12% for 83 Agility Chasm shortcut');
		} else if (skillsAsLevels.agility >= 73) {
			timeToFinish = reduceNumByPercent(timeToFinish, 7);
			messages.push('7% for 73 Agility Chasm shortcut');
		}
	}

	if (percentReduced >= 1) messages.push(`${percentReduced}% for KC`);

	timeToFinish /= 2;
	messages.push('2x BSO Boost');

	if (gearBank.gear.wildy.hasEquipped(['Hellfire bow']) && isInWilderness) {
		timeToFinish /= 3;
		messages.push('3x boost for Hellfire bow');
	}

	let currentTaskOptions: CombatMethodOptions = {};
	const itemCost = new Bank();
	const materialCost = new MaterialBank();
	const charges = new ChargeBank();
	const consumables: Consumable[] = [];
	const confirmations: string[] = [];

	for (const boost of mainBoostEffects) {
		const arr = Array.isArray(boost) ? boost : [boost];
		const results = arr.map(res =>
			res.run({ ...args, currentTaskOptions, ...getAttackStylesContext(attackStyles) })
		);
		const error = results.find(res => typeof res === 'string');
		if (error) return error;
		const [res] = results
			.filter(res => Boolean(res))
			.sort((a, b) => {
				if (!isBoostResult(a) || !isBoostResult(b)) {
					throw new Error('Shouldnt happen');
				}
				if (!a.percentageReduction || !b.percentageReduction) throw new Error('Shouldnt happen');
				return b.percentageReduction - a.percentageReduction;
			});

		if (!res) continue;
		if (typeof res === 'string') return res;
		const subResults = (Array.isArray(res) ? res : [res]).flat().sort((a, b) => {
			if (a.percentageReduction && b.percentageReduction) {
				return b.percentageReduction - a.percentageReduction;
			}
			return 0;
		});
		for (const boostResult of subResults) {
			if (boostResult.changes) {
				currentTaskOptions = mergeDeep(currentTaskOptions, boostResult.changes);
			}
			if (boostResult.percentageReduction) {
				timeToFinish = reduceNumByPercent(timeToFinish, boostResult.percentageReduction);
			} else if (boostResult.percentageIncrease) {
				timeToFinish = increaseNumByPercent(timeToFinish, boostResult.percentageIncrease);
			}
			if (boostResult.itemCost) itemCost.add(boostResult.itemCost);
			if (boostResult.materialCost) materialCost.add(boostResult.materialCost);
			if (boostResult.consumables) consumables.push(...boostResult.consumables);
			if (boostResult.charges) charges.add(boostResult.charges);
			if (boostResult.confirmation) confirmations.push(boostResult.confirmation);
			if (boostResult.message) messages.push(boostResult.message);
		}
	}

	timeToFinish = Math.ceil(timeToFinish);

	if (monster.itemCost) {
		consumables.push(...(Array.isArray(monster.itemCost) ? monster.itemCost : [monster.itemCost]));
	}

	const consumablesCost = getItemCostFromConsumables({
		consumableCosts: consumables,
		gearBank,
		timeToFinish,
		maxTripLength,
		inputQuantity,
		slayerKillsRemaining: args.killsRemaining
	});
	timeToFinish = Math.floor(consumablesCost.timeToFinish);

	const updateBank = new UpdateBank();
	updateBank.itemCostBank.add(itemCost);
	updateBank.materialsCostBank.add(materialCost);
	updateBank.chargeBank.add(charges);

	if (consumablesCost.itemCost) {
		updateBank.itemCostBank.add(consumablesCost.itemCost);
	}

	if (consumablesCost?.boosts) {
		messages.push(...consumablesCost.boosts.map(m => m.message));
	}

	const result = schema.parse({
		timeToFinish,
		messages,
		currentTaskOptions,
		finalQuantity: consumablesCost.finalQuantity,
		confirmations,
		updateBank
	});

	return result;
}
