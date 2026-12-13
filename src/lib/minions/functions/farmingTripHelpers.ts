import { formatDuration, reduceNumByPercent, Time } from '@oldschoolgg/toolkit';
import { percentChance } from 'node-rng';
import { Bank } from 'oldschooljs';

import type { CropUpgradeType } from '@/prisma/main/enums.js';
import { BitField } from '@/lib/constants.js';
import { calcNumOfPatches } from '@/lib/skilling/skills/farming/utils/calcsFarming.js';
import {
	farmingBoostMessages,
	formatCropProtectionPayment,
	formatMissingCropProtectionPayment,
	formatMissingFavouritedCompost,
	formatPatchTreatment,
	formatTreeRemovalPreparation
} from '@/lib/skilling/skills/farming/utils/farmingFormatters.js';
import { findPlant } from '@/lib/skilling/skills/farming/utils/farmingHelpers.js';
import type { IPatchDataDetailed } from '@/lib/skilling/skills/farming/utils/types.js';
import type { Plant } from '@/lib/skilling/types.js';

export interface PrepareFarmingStepOptions {
	user: MUser;
	plant: Plant;
	quantity: number | null;
	pay: boolean;
	patchDetailed: IPatchDataDetailed;
	maxTripLength: number;
	availableBank: Bank;
	compostTier: CropUpgradeType;
	compostWarning?: boolean;
}

export interface PreparedFarmingStep {
	quantity: number;
	duration: number;
	cost: Bank;
	didPay: boolean;
	upgradeType: CropUpgradeType | null;
	infoStr: string[];
	boostStr: string[];
	treeChopFee: number;
}

export function treeCheck(
	plant: Plant,
	wcLevel: number,
	bal: number,
	quantity: number
): { error: string | null; fee: number } {
	if (plant.needsChopForHarvest && plant.treeWoodcuttingLevel && wcLevel < plant.treeWoodcuttingLevel) {
		const gpToCutTree = (plant.seedType === 'redwood' ? 2000 : 200) * quantity;
		if (gpToCutTree > 0) {
			if (bal < gpToCutTree) {
				return {
					error: `Your minion does not have ${plant.treeWoodcuttingLevel} Woodcutting or the ${gpToCutTree} GP required to be able to harvest the currently planted trees, and so they cannot harvest them.`,
					fee: gpToCutTree
				};
			}
			return { error: null, fee: gpToCutTree };
		}
	}
	return { error: null, fee: 0 };
}

export async function prepareFarmingStep({
	user,
	plant,
	quantity,
	pay,
	patchDetailed,
	maxTripLength,
	availableBank,
	compostTier,
	compostWarning = user.bitfield.includes(BitField.CompostWarning)
}: PrepareFarmingStepOptions): Promise<
	{ success: true; data: PreparedFarmingStep } | { success: false; error: string; reason?: 'missing_compost' }
> {
	const infoStr: string[] = [];
	const boostStr: string[] = [];

	if (patchDetailed.ready === false) {
		return {
			success: false,
			error: `Please come back when your crops have finished growing in ${formatDuration(patchDetailed.readyIn!)}!`
		};
	}

	const currentWoodcuttingLevel = user.skillLevel('woodcutting');

	let treeChopCost = 0;
	if (patchDetailed.patchPlanted) {
		const plantedPlant = patchDetailed.plant ?? findPlant(patchDetailed.lastPlanted);
		if (plantedPlant) {
			const { error: treeError, fee } = treeCheck(
				plantedPlant,
				currentWoodcuttingLevel,
				availableBank.amount('Coins'),
				patchDetailed.lastQuantity
			);
			if (treeError) {
				return { success: false, error: treeError };
			}
			treeChopCost = fee;
		}
	}

	const [numOfPatches] = calcNumOfPatches(plant, user, user.QP);
	if (numOfPatches === 0) {
		return { success: false, error: 'There are no patches available for you.' };
	}

	const timePerPatchTravel = Time.Second * plant.timePerPatchTravel;
	const timePerPatchHarvest = Time.Second * plant.timePerHarvest;
	const timePerPatchPlant = Time.Second * 5;

	const maxCanDo = Math.floor(maxTripLength / (timePerPatchTravel + timePerPatchPlant + timePerPatchHarvest));
	let quantityToDo = quantity ?? maxCanDo;
	quantityToDo = Math.min(quantityToDo, numOfPatches);

	if (quantityToDo <= 0) {
		return {
			success: false,
			error: 'There are no patches available for you.'
		};
	}

	const inputItems = [...plant.inputItems.items()];
	for (const [seed, qty] of inputItems) {
		const availableQty = availableBank.amount(seed.id);
		if (availableQty < qty) {
			const singleCost = new Bank().add(seed.id, qty);
			return { success: false, error: `You don't own ${singleCost}.` };
		}
		const maxForThisSeed = Math.floor(availableQty / qty);
		quantityToDo = Math.min(quantityToDo, maxForThisSeed);
	}

	if (quantityToDo <= 0) {
		const minimumCost = inputItems.reduce((bank, [seed, qty]) => bank.add(seed.id, qty), new Bank());
		return { success: false, error: `You don't own ${minimumCost}.` };
	}

	const cost = inputItems.reduce((bank, [seed, qty]) => bank.add(seed.id, qty * quantityToDo), new Bank());

	const hasScrollOfLife = user.owns('Scroll of life');
	const hasFarmingMasterCape = user.hasEquippedOrInBank('Farming master cape');
	let seedSavingPercent = 0;
	if (hasScrollOfLife && hasFarmingMasterCape) seedSavingPercent = 50;
	else if (hasScrollOfLife || hasFarmingMasterCape) seedSavingPercent = 15;
	if (seedSavingPercent > 0) {
		boostStr.push(`${seedSavingPercent}% less seeds used`);
		for (const [seed] of inputItems) {
			const amountCost = cost.amount(seed.id);
			for (let i = 0; i < amountCost; i++) {
				if (percentChance(seedSavingPercent)) cost.remove(seed.id, 1);
			}
		}
	}

	if (treeChopCost > 0) {
		infoStr.push(formatTreeRemovalPreparation(treeChopCost));
	}

	if (!availableBank.has(cost)) {
		return { success: false, error: `You don't own ${cost}.` };
	}

	const wantsToPay = (pay || user.user.minion_defaultPay) && plant.canPayFarmer;
	let didPay = false;
	if (wantsToPay && plant.protectionPayment) {
		const paymentCost = plant.protectionPayment.clone().multiply(quantityToDo);
		if (availableBank.has(paymentCost)) {
			cost.add(paymentCost);
			didPay = true;
			infoStr.push(formatCropProtectionPayment(paymentCost));
		} else {
			infoStr.push(formatMissingCropProtectionPayment());
		}
	}

	let upgradeType: CropUpgradeType | null = null;
	if ((didPay && plant.canCompostAndPay) || (!didPay && plant.canCompostPatch && compostTier)) {
		const compostCost = new Bank().add(compostTier, quantityToDo);
		if (availableBank.has(compostCost)) {
			infoStr.push(formatPatchTreatment(compostCost));
			cost.add(compostCost);
			upgradeType = compostTier;
		} else if (compostWarning) {
			return {
				success: false,
				error: formatMissingFavouritedCompost(
					compostTier,
					compostCost,
					availableBank.amount(compostTier),
					user.mention
				),
				reason: 'missing_compost'
			};
		}
	}

	let duration = 0;
	if (patchDetailed.patchPlanted) {
		duration = patchDetailed.lastQuantity * (timePerPatchTravel + timePerPatchPlant + timePerPatchHarvest);
		if (quantityToDo > patchDetailed.lastQuantity) {
			duration += (quantityToDo - patchDetailed.lastQuantity) * (timePerPatchTravel + timePerPatchPlant);
		}
	} else {
		duration = quantityToDo * (timePerPatchTravel + timePerPatchPlant);
	}

	if (user.hasGracefulEquipped()) {
		boostStr.push(farmingBoostMessages.gracefulTime);
		duration *= 0.9;
	}

	if (user.hasEquippedOrInBank('Ring of endurance')) {
		boostStr.push(farmingBoostMessages.ringOfEnduranceTime);
		duration *= 0.9;
	}

	if (user.bitfield.includes(BitField.HasMoondashCharm)) {
		boostStr.push('25% faster for Moondash charm');
		duration = reduceNumByPercent(duration, 25);
	}

	if (user.hasDiary('ardougne.hard')) {
		boostStr.push(farmingBoostMessages.ardougneHardTime);
		duration *= 0.96;
	}

	if (user.hasDiary('ardougne.elite')) {
		boostStr.push(farmingBoostMessages.ardougneEliteTime);
		duration *= 0.96;
	}

	if (duration > maxTripLength) {
		return {
			success: false,
			error: `${user.minionName} can't go on trips longer than ${formatDuration(maxTripLength)}, try a lower quantity. The highest amount of ${plant.name} you can plant is ${maxCanDo}.`
		};
	}

	return {
		success: true,
		data: {
			quantity: quantityToDo,
			duration,
			cost,
			didPay,
			upgradeType,
			infoStr,
			boostStr,
			treeChopFee: treeChopCost
		}
	};
}
